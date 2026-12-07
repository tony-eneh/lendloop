import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import { sign } from "../convex/lib/signing";
import { addDays, drill, insertLoan, setup, signIn, type TestConvex } from "./helpers";

const SECRET = "test-webhook-secret";

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("LENDLOOP_WEBHOOK_SECRET", SECRET);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

async function signedFetch(
  t: TestConvex,
  path: string,
  body: unknown,
  { secret = SECRET, ageSeconds = 0 } = {},
) {
  const rawBody = body === undefined ? "" : JSON.stringify(body);
  const timestamp = String(Math.floor(Date.now() / 1000) - ageSeconds);
  return t.fetch(path, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      "Content-Type": "application/json",
      "X-LendLoop-Timestamp": timestamp,
      "X-LendLoop-Signature": await sign(secret, timestamp, rawBody),
    },
    body: body === undefined ? undefined : rawBody,
  });
}

async function overdueWorld() {
  const t = setup();
  const alice = await signIn(t, "Alice Lender");
  const bob = await signIn(t, "Bob Borrower");
  const toolId = await alice.as.mutation(api.tools.create, drill);
  const overdueId = await insertLoan(t, {
    toolId,
    borrowerId: bob.userId,
    lenderId: alice.userId,
    startDate: addDays(-5),
    endDate: addDays(-2),
    status: "approved",
  });
  // Not overdue: ends today, and a returned loan that ended in the past.
  await insertLoan(t, {
    toolId,
    borrowerId: bob.userId,
    lenderId: alice.userId,
    startDate: addDays(0),
    endDate: addDays(0),
    status: "approved",
  });
  await insertLoan(t, {
    toolId,
    borrowerId: bob.userId,
    lenderId: alice.userId,
    startDate: addDays(-9),
    endDate: addDays(-7),
    status: "returned",
  });
  return { t, alice, bob, overdueId };
}

describe("GET /n8n/overdue-loans", () => {
  test("valid signature: 200 with only the fields a reminder needs", async () => {
    const { t, overdueId } = await overdueWorld();
    const response = await signedFetch(t, "/n8n/overdue-loans", undefined);
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.loans).toEqual([
      {
        loanId: overdueId,
        idempotencyKey: `reminder:${overdueId}:${addDays(0)}`,
        toolName: "Cordless drill",
        endDate: addDays(-2),
        daysOverdue: 2,
        borrower: { firstName: "Bob", email: "bob-borrower@example.com" },
      },
    ]);
  });

  test("bad signature: 401", async () => {
    const { t } = await overdueWorld();
    const response = await signedFetch(t, "/n8n/overdue-loans", undefined, { secret: "wrong" });
    expect(response.status).toBe(401);
  });

  test("stale timestamp (replay): 401", async () => {
    const { t } = await overdueWorld();
    const response = await signedFetch(t, "/n8n/overdue-loans", undefined, { ageSeconds: 301 });
    expect(response.status).toBe(401);
  });

  test("missing headers: 401", async () => {
    const { t } = await overdueWorld();
    const response = await t.fetch("/n8n/overdue-loans", { method: "GET" });
    expect(response.status).toBe(401);
  });
});

describe("POST /n8n/reminder-status", () => {
  test("is idempotent: a retried write-back creates exactly one event", async () => {
    const { t, bob, overdueId } = await overdueWorld();
    const body = {
      loanId: overdueId,
      idempotencyKey: `reminder:${overdueId}:${addDays(0)}`,
      status: "sent",
      detail: "Reminder emailed",
    };

    const first = await signedFetch(t, "/n8n/reminder-status", body);
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ ok: true, duplicate: false });

    const retry = await signedFetch(t, "/n8n/reminder-status", body);
    expect(retry.status).toBe(200);
    expect(await retry.json()).toEqual({ ok: true, duplicate: true });

    const events = await t.run((ctx) => ctx.db.query("automationEvents").collect());
    expect(events.filter((e) => e.kind === "overdue_reminder")).toHaveLength(1);

    // Reminded loans drop out of today's overdue list, and show up as activity.
    const again = await signedFetch(t, "/n8n/overdue-loans", undefined);
    expect((await again.json()).loans).toEqual([]);
    const [loan] = (await bob.as.query(api.loans.myRequests, {})).filter((l) => l._id === overdueId);
    expect(loan.isOverdue).toBe(true);
    expect(loan.activity[0]).toMatchObject({ kind: "overdue_reminder", status: "sent" });
  });

  test("rejects malformed bodies and keys that do not match the loan", async () => {
    const { t, overdueId } = await overdueWorld();
    const missing = await signedFetch(t, "/n8n/reminder-status", { loanId: overdueId });
    expect(missing.status).toBe(400);
    const mismatched = await signedFetch(t, "/n8n/reminder-status", {
      loanId: overdueId,
      idempotencyKey: "reminder:someone-else:2026-01-01",
      status: "sent",
    });
    expect(mismatched.status).toBe(400);
  });

  test("bad signature: 401 and nothing is written", async () => {
    const { t, overdueId } = await overdueWorld();
    const response = await signedFetch(
      t,
      "/n8n/reminder-status",
      { loanId: overdueId, idempotencyKey: `reminder:${overdueId}:x`, status: "sent" },
      { secret: "wrong" },
    );
    expect(response.status).toBe(401);
    expect(await t.run((ctx) => ctx.db.query("automationEvents").collect())).toEqual([]);
  });
});

describe("POST /n8n/automation-failure", () => {
  test("records an n8n failure once per execution", async () => {
    const { t } = await overdueWorld();
    const body = {
      workflow: "LendLoop - Overdue reminders",
      executionId: "42",
      node: "Fetch overdue loans",
      message: "connect ECONNREFUSED",
    };
    expect((await signedFetch(t, "/n8n/automation-failure", body)).status).toBe(200);
    expect((await signedFetch(t, "/n8n/automation-failure", body)).status).toBe(200);
    const failures = await t.run((ctx) => ctx.db.query("automationEvents").collect());
    expect(failures).toHaveLength(1);
    expect(failures[0]).toMatchObject({ kind: "failure", status: "failed" });
  });
});
