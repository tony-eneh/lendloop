import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import { addDays, drill, insertLoan, makeAdmin, setup, signIn } from "./helpers";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("public landing query", () => {
  test("returns only name and category, and hides tools that are lent out", async () => {
    const t = setup();
    const alice = await signIn(t, "Alice Lender");
    const bob = await signIn(t, "Bob Borrower");
    await alice.as.mutation(api.tools.create, drill);
    const ladderId = await alice.as.mutation(api.tools.create, {
      ...drill,
      name: "Ladder",
      category: "other",
    });
    await insertLoan(t, {
      toolId: ladderId,
      borrowerId: bob.userId,
      lenderId: alice.userId,
      startDate: addDays(-1),
      endDate: addDays(2),
      status: "approved",
    });

    const tools = await t.query(api.tools.listPublic, {});
    expect(tools).toEqual([{ name: "Cordless drill", category: "power_tools", imageUrl: null }]);
    expect(Object.keys(tools[0]).sort()).toEqual(["category", "imageUrl", "name"]);
  });
});

describe("authentication", () => {
  test("signed-out callers cannot use the app", async () => {
    const t = setup();
    await expect(t.query(api.tools.list, {})).rejects.toThrow("You must be signed in.");
    await expect(t.mutation(api.tools.create, drill)).rejects.toThrow("You must be signed in.");
    await expect(t.query(api.loans.myRequests, {})).rejects.toThrow("You must be signed in.");
  });

  test("new users always get role user, even on repeat sign-in", async () => {
    const t = setup();
    const alice = await signIn(t, "Alice");
    await alice.as.mutation(api.users.store, {});
    expect(await alice.as.query(api.users.me, {})).toMatchObject({ role: "user", trustedLender: false });
  });
});

describe("tool ownership", () => {
  test("a user cannot edit or delete someone else's tool", async () => {
    const t = setup();
    const alice = await signIn(t, "Alice");
    const mallory = await signIn(t, "Mallory");
    const toolId = await alice.as.mutation(api.tools.create, drill);

    await expect(
      mallory.as.mutation(api.tools.update, { toolId, ...drill, name: "Mine now" }),
    ).rejects.toThrow("You can only manage your own tools.");
    await expect(mallory.as.mutation(api.tools.remove, { toolId })).rejects.toThrow(
      "You can only manage your own tools.",
    );

    await alice.as.mutation(api.tools.update, { toolId, ...drill, name: "Drill v2" });
    const mine = await alice.as.query(api.tools.mine, {});
    expect(mine.map((tool) => tool.name)).toEqual(["Drill v2"]);
  });
});

describe("loan permissions", () => {
  test("only the lender can approve, only the borrower can cancel", async () => {
    const t = setup();
    const alice = await signIn(t, "Alice");
    const bob = await signIn(t, "Bob");
    const mallory = await signIn(t, "Mallory");
    const toolId = await alice.as.mutation(api.tools.create, drill);
    const loanId = await bob.as.mutation(api.loans.request, {
      toolId,
      startDate: addDays(1),
      endDate: addDays(3),
    });

    await expect(
      mallory.as.mutation(api.loans.updateStatus, { loanId, status: "approved" }),
    ).rejects.toThrow("Only the lender");
    await expect(
      bob.as.mutation(api.loans.updateStatus, { loanId, status: "approved" }),
    ).rejects.toThrow("Only the lender");
    await expect(
      alice.as.mutation(api.loans.updateStatus, { loanId, status: "cancelled" }),
    ).rejects.toThrow("Only the borrower");

    // Third parties do not see the loan in their views either.
    expect(await mallory.as.query(api.loans.incoming, {})).toEqual([]);
    expect(await mallory.as.query(api.loans.myRequests, {})).toEqual([]);
  });
});

describe("admin", () => {
  test("non-admins cannot call admin functions", async () => {
    const t = setup();
    const alice = await signIn(t, "Alice");
    const toolId = await alice.as.mutation(api.tools.create, drill);

    const paginationOpts = { numItems: 10, cursor: null };
    await expect(alice.as.query(api.admin.overview, {})).rejects.toThrow("Admins only.");
    await expect(alice.as.query(api.admin.members, { paginationOpts })).rejects.toThrow("Admins only.");
    await expect(alice.as.query(api.admin.listings, { paginationOpts })).rejects.toThrow("Admins only.");
    await expect(alice.as.query(api.admin.loans, { paginationOpts })).rejects.toThrow("Admins only.");
    await expect(alice.as.query(api.admin.automation, { paginationOpts })).rejects.toThrow("Admins only.");
    await expect(alice.as.mutation(api.admin.removeTool, { toolId })).rejects.toThrow("Admins only.");
    await expect(
      alice.as.mutation(api.admin.setTrustedLender, { userId: alice.userId, trusted: true }),
    ).rejects.toThrow("Admins only.");
  });

  test("admins can remove any listing, see all loans and mark trusted lenders", async () => {
    const t = setup();
    const admin = await makeAdmin(t);
    const alice = await signIn(t, "Alice");
    const bob = await signIn(t, "Bob");
    const toolId = await alice.as.mutation(api.tools.create, drill);
    await bob.as.mutation(api.loans.request, { toolId, startDate: addDays(1), endDate: addDays(2) });

    const loans = await admin.as.query(api.admin.loans, { paginationOpts: { numItems: 10, cursor: null } });
    expect(loans.page).toHaveLength(1);

    await admin.as.mutation(api.admin.setTrustedLender, { userId: alice.userId, trusted: true });
    const [listed] = await bob.as.query(api.tools.list, {});
    expect(listed.ownerTrusted).toBe(true);

    await admin.as.mutation(api.admin.removeTool, { toolId });
    expect(await bob.as.query(api.tools.list, {})).toEqual([]);
    // The pending request on the removed tool was declined, not left dangling.
    const [request] = await bob.as.query(api.loans.myRequests, {});
    expect(request.status).toBe("declined");
  });
});
