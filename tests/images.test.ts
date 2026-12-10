import { describe, expect, test, vi } from "vitest";
import { api, internal } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { drill, makeAdmin, setup, signIn, type TestConvex } from "./helpers";

const store = (t: TestConvex, type: string, bytes = 1024) =>
  t.run((ctx) => ctx.storage.store(new Blob([new Uint8Array(bytes)], { type })));

const fileExists = (t: TestConvex, id: Id<"_storage">) =>
  t.run(async (ctx) => (await ctx.db.system.get(id)) !== null);

describe("listing photos", () => {
  test("only signed-in users get an upload URL", async () => {
    const t = setup();
    await expect(t.mutation(api.tools.generateUploadUrl, {})).rejects.toThrow("You must be signed in.");
    const alice = await signIn(t, "Alice");
    expect(await alice.as.mutation(api.tools.generateUploadUrl, {})).toEqual(expect.any(String));
  });

  test("an attached photo is served to signed-in lists but never on the public one", async () => {
    const t = setup();
    const alice = await signIn(t, "Alice");
    const imageId = await store(t, "image/jpeg");
    await alice.as.mutation(api.tools.create, { ...drill, imageId });

    const [publicTool] = await t.query(api.tools.listPublic, {});
    expect(Object.keys(publicTool).sort()).toEqual(["category", "name"]);
    const [listed] = await alice.as.query(api.tools.list, {});
    expect(listed.imageUrl).toEqual(expect.any(String));
    const [mine] = await alice.as.query(api.tools.mine, {});
    expect(mine.imageUrl).toEqual(expect.any(String));
  });

  test("rejects files that are not JPEG, PNG or WebP, or larger than 5 MB", async () => {
    const t = setup();
    const alice = await signIn(t, "Alice");
    const html = await store(t, "text/html");
    await expect(alice.as.mutation(api.tools.create, { ...drill, imageId: html })).rejects.toThrow(
      "Photos must be JPEG, PNG or WebP images.",
    );
    const svg = await store(t, "image/svg+xml");
    await expect(alice.as.mutation(api.tools.create, { ...drill, imageId: svg })).rejects.toThrow(
      "Photos must be JPEG, PNG or WebP images.",
    );
    const huge = await store(t, "image/png", 5 * 1024 * 1024 + 1);
    await expect(alice.as.mutation(api.tools.create, { ...drill, imageId: huge })).rejects.toThrow(
      "Photos must be 5 MB or smaller.",
    );
    expect(await alice.as.query(api.tools.mine, {})).toEqual([]);
  });

  test("a user cannot attach a photo that belongs to someone else's listing", async () => {
    const t = setup();
    const alice = await signIn(t, "Alice");
    const bob = await signIn(t, "Bob");
    const imageId = await store(t, "image/png");
    await alice.as.mutation(api.tools.create, { ...drill, imageId });

    await expect(bob.as.mutation(api.tools.create, { ...drill, imageId })).rejects.toThrow(
      "That photo belongs to another listing.",
    );
    const bobTool = await bob.as.mutation(api.tools.create, drill);
    await expect(
      bob.as.mutation(api.tools.update, { toolId: bobTool, ...drill, imageId }),
    ).rejects.toThrow("That photo belongs to another listing.");
  });

  test("replacing or removing a photo deletes the old file; omitting imageId keeps it", async () => {
    const t = setup();
    const alice = await signIn(t, "Alice");
    const first = await store(t, "image/png");
    const toolId = await alice.as.mutation(api.tools.create, { ...drill, imageId: first });

    await alice.as.mutation(api.tools.update, { toolId, ...drill, name: "Drill" });
    expect(await fileExists(t, first)).toBe(true);

    const second = await store(t, "image/webp");
    await alice.as.mutation(api.tools.update, { toolId, ...drill, imageId: second });
    expect(await fileExists(t, first)).toBe(false);

    await alice.as.mutation(api.tools.update, { toolId, ...drill, imageId: null });
    expect(await fileExists(t, second)).toBe(false);
    const [tool] = await alice.as.query(api.tools.mine, {});
    expect(tool.imageId).toBeUndefined();
    expect(tool.imageUrl).toBeNull();
  });

  test("deleting a tool, by its owner or an admin, deletes its photo", async () => {
    const t = setup();
    const alice = await signIn(t, "Alice");
    const admin = await makeAdmin(t);
    const a = await store(t, "image/png");
    const b = await store(t, "image/png");
    const own = await alice.as.mutation(api.tools.create, { ...drill, imageId: a });
    const moderated = await alice.as.mutation(api.tools.create, { ...drill, imageId: b });

    await alice.as.mutation(api.tools.remove, { toolId: own });
    await admin.as.mutation(api.admin.removeTool, { toolId: moderated });
    expect(await fileExists(t, a)).toBe(false);
    expect(await fileExists(t, b)).toBe(false);
  });

  test("the daily sweep deletes day-old uploads that no listing uses", async () => {
    vi.useFakeTimers();
    try {
      const t = setup();
      const alice = await signIn(t, "Alice");
      const used = await store(t, "image/png");
      const orphan = await store(t, "image/png");
      await alice.as.mutation(api.tools.create, { ...drill, imageId: used });

      expect(await t.mutation(internal.images.sweepOrphans, {})).toEqual({ deleted: 0 });
      vi.advanceTimersByTime(25 * 60 * 60 * 1000);
      const fresh = await store(t, "image/png");

      expect(await t.mutation(internal.images.sweepOrphans, {})).toEqual({ deleted: 1 });
      expect(await fileExists(t, orphan)).toBe(false);
      expect(await fileExists(t, used)).toBe(true);
      expect(await fileExists(t, fresh)).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});
