import { describe, expect, test } from "vitest";
import { api } from "../convex/_generated/api";
import { addDays, drill, insertLoan, makeAdmin, setup, signIn, type TestConvex } from "./helpers";

const first = (numItems: number) => ({ numItems, cursor: null });

/** Walks every page of an admin list and returns all rows. */
async function allPages<T>(fetch: (cursor: string | null) => Promise<{ page: T[]; isDone: boolean; continueCursor: string }>) {
  const rows: T[] = [];
  let cursor: string | null = null;
  for (let i = 0; i < 50; i++) {
    const result = await fetch(cursor);
    rows.push(...result.page);
    if (result.isDone) return rows;
    cursor = result.continueCursor;
  }
  throw new Error("pagination did not finish");
}

async function neighborhood(t: TestConvex) {
  const admin = await makeAdmin(t);
  const alice = await signIn(t, "Alice Moreno");
  const bob = await signIn(t, "Bob Okafor");
  const tools = [];
  for (const [name, category] of [
    ["Cordless drill", "power_tools"],
    ["Hedge trimmer", "garden"],
    ["Garden hose", "garden"],
    ["Stand mixer", "kitchen"],
    ["Tent", "camping"],
  ] as const) {
    tools.push(await alice.as.mutation(api.tools.create, { ...drill, name, category }));
  }
  return { admin, alice, bob, tools };
}

describe("admin overview", () => {
  test("counts members, listings and loans by state", async () => {
    const t = setup();
    const { admin, alice, bob, tools } = await neighborhood(t);
    await bob.as.mutation(api.loans.request, { toolId: tools[0], startDate: addDays(1), endDate: addDays(2) });
    await insertLoan(t, {
      toolId: tools[1],
      borrowerId: bob.userId,
      lenderId: alice.userId,
      startDate: addDays(-5),
      endDate: addDays(-1),
      status: "approved",
    });
    expect(await admin.as.query(api.admin.overview, {})).toMatchObject({
      members: 3,
      listings: 5,
      requested: 1,
      active: 1,
      overdue: 1,
    });
  });
});

describe("admin members table", () => {
  test("pages through every member exactly once", async () => {
    const t = setup();
    const { admin } = await neighborhood(t);
    for (const name of ["Carol", "Dan", "Eve", "Frank"]) await signIn(t, name);

    const firstPage = await admin.as.query(api.admin.members, { paginationOpts: first(3) });
    expect(firstPage.page).toHaveLength(3);
    expect(firstPage.isDone).toBe(false);

    const rows = await allPages((cursor) =>
      admin.as.query(api.admin.members, { paginationOpts: { numItems: 3, cursor } }),
    );
    expect(rows).toHaveLength(7);
    expect(new Set(rows.map((r) => r._id)).size).toBe(7);
    // Rows carry only what the table shows.
    expect(Object.keys(rows[0]).sort()).toEqual(["_creationTime", "_id", "email", "name", "role", "trustedLender"]);
  });

  test("searches by name or email and filters by role and trust", async () => {
    const t = setup();
    const { admin, alice } = await neighborhood(t);
    await admin.as.mutation(api.admin.setTrustedLender, { userId: alice.userId, trusted: true });

    const byName = await admin.as.query(api.admin.members, { paginationOpts: first(10), search: "okafor" });
    expect(byName.page.map((m) => m.name)).toEqual(["Bob Okafor"]);
    const byEmail = await admin.as.query(api.admin.members, { paginationOpts: first(10), search: "alice-moreno@example.com" });
    expect(byEmail.page.map((m) => m.name)).toEqual(["Alice Moreno"]);

    const admins = await admin.as.query(api.admin.members, { paginationOpts: first(10), role: "admin" });
    expect(admins.page.map((m) => m.name)).toEqual(["Ada Admin"]);
    const trusted = await admin.as.query(api.admin.members, { paginationOpts: first(10), trusted: true });
    expect(trusted.page.map((m) => m.name)).toEqual(["Alice Moreno"]);
  });
});

describe("admin listings table", () => {
  test("filters by category, searches by name and pages", async () => {
    const t = setup();
    const { admin } = await neighborhood(t);

    const garden = await admin.as.query(api.admin.listings, { paginationOpts: first(10), category: "garden" });
    expect(garden.page.map((r) => r.name).sort()).toEqual(["Garden hose", "Hedge trimmer"]);
    expect(garden.page[0]).toMatchObject({ ownerName: "Alice Moreno", onLoanUntil: null, imageUrl: null });

    const search = await admin.as.query(api.admin.listings, { paginationOpts: first(10), search: "mixer" });
    expect(search.page.map((r) => r.name)).toEqual(["Stand mixer"]);

    const rows = await allPages((cursor) =>
      admin.as.query(api.admin.listings, { paginationOpts: { numItems: 2, cursor } }),
    );
    expect(rows).toHaveLength(5);
  });
});

describe("admin loans table", () => {
  test("filters by status and lists overdue loans", async () => {
    const t = setup();
    const { admin, alice, bob, tools } = await neighborhood(t);
    await bob.as.mutation(api.loans.request, { toolId: tools[0], startDate: addDays(1), endDate: addDays(2) });
    const base = { borrowerId: bob.userId, lenderId: alice.userId };
    await insertLoan(t, { ...base, toolId: tools[1], startDate: addDays(-5), endDate: addDays(-1), status: "approved" });
    await insertLoan(t, { ...base, toolId: tools[2], startDate: addDays(0), endDate: addDays(3), status: "approved" });
    await insertLoan(t, { ...base, toolId: tools[3], startDate: addDays(-9), endDate: addDays(-8), status: "returned" });

    const all = await admin.as.query(api.admin.loans, { paginationOpts: first(10) });
    expect(all.page).toHaveLength(4);
    const approved = await admin.as.query(api.admin.loans, { paginationOpts: first(10), status: "approved" });
    expect(approved.page.map((l) => l.toolName).sort()).toEqual(["Garden hose", "Hedge trimmer"]);
    const overdue = await admin.as.query(api.admin.loans, { paginationOpts: first(10), overdueOnly: true });
    expect(overdue.page.map((l) => [l.toolName, l.isOverdue])).toEqual([["Hedge trimmer", true]]);
    expect(overdue.page[0]).toMatchObject({ borrowerName: "Bob Okafor", lenderName: "Alice Moreno" });
  });
});

describe("admin automation table", () => {
  test("filters by kind and status", async () => {
    const t = setup();
    const { admin } = await neighborhood(t);
    const now = Date.now();
    await t.run(async (ctx) => {
      const event = (kind: "request_notification" | "overdue_reminder" | "failure", status: "sent" | "failed", i: number) =>
        ctx.db.insert("automationEvents", { kind, status, idempotencyKey: `k${i}`, createdAt: now + i });
      await event("request_notification", "sent", 1);
      await event("request_notification", "failed", 2);
      await event("overdue_reminder", "sent", 3);
      await event("failure", "failed", 4);
    });

    const all = await admin.as.query(api.admin.automation, { paginationOpts: first(10) });
    expect(all.page.map((e) => e.idempotencyKey)).toEqual(["k4", "k3", "k2", "k1"]);
    const failed = await admin.as.query(api.admin.automation, { paginationOpts: first(10), status: "failed" });
    expect(failed.page.map((e) => e.idempotencyKey)).toEqual(["k4", "k2"]);
    const both = await admin.as.query(api.admin.automation, {
      paginationOpts: first(10),
      kind: "request_notification",
      status: "sent",
    });
    expect(both.page.map((e) => e.idempotencyKey)).toEqual(["k1"]);
  });
});
