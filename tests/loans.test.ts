import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import { addDays, drill, insertLoan, setup, signIn } from "./helpers";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

async function world() {
  const t = setup();
  const alice = await signIn(t, "Alice Lender");
  const bob = await signIn(t, "Bob Borrower");
  const carol = await signIn(t, "Carol Borrower");
  const toolId = await alice.as.mutation(api.tools.create, drill);
  return { t, alice, bob, carol, toolId };
}

describe("borrow request validation", () => {
  test("you cannot borrow your own tool", async () => {
    const { alice, toolId } = await world();
    await expect(
      alice.as.mutation(api.loans.request, { toolId, startDate: addDays(1), endDate: addDays(2) }),
    ).rejects.toThrow("You cannot borrow your own tool.");
  });

  test("rejects invalid, reversed, past and overly long date ranges", async () => {
    const { bob, toolId } = await world();
    const request = (startDate: string, endDate: string) =>
      bob.as.mutation(api.loans.request, { toolId, startDate, endDate });

    await expect(request("2026-02-30", "2026-03-01")).rejects.toThrow("valid YYYY-MM-DD");
    await expect(request(addDays(3), addDays(1))).rejects.toThrow("on or before end date");
    await expect(request(addDays(-1), addDays(1))).rejects.toThrow("cannot be in the past");
    await expect(request(addDays(1), addDays(40))).rejects.toThrow("limited to 30 days");
  });

  test("rejects requests overlapping an approved loan, allows adjacent ones", async () => {
    const { alice, bob, carol, toolId } = await world();
    const loanId = await bob.as.mutation(api.loans.request, {
      toolId,
      startDate: addDays(1),
      endDate: addDays(3),
    });
    await alice.as.mutation(api.loans.updateStatus, { loanId, status: "approved" });

    await expect(
      carol.as.mutation(api.loans.request, { toolId, startDate: addDays(3), endDate: addDays(5) }),
    ).rejects.toThrow("already booked");
    await carol.as.mutation(api.loans.request, { toolId, startDate: addDays(4), endDate: addDays(5) });
  });

  test("approving is blocked when another approved loan overlaps", async () => {
    const { alice, bob, carol, toolId } = await world();
    const first = await bob.as.mutation(api.loans.request, {
      toolId,
      startDate: addDays(1),
      endDate: addDays(3),
    });
    const second = await carol.as.mutation(api.loans.request, {
      toolId,
      startDate: addDays(2),
      endDate: addDays(4),
    });
    await alice.as.mutation(api.loans.updateStatus, { loanId: first, status: "approved" });
    await expect(
      alice.as.mutation(api.loans.updateStatus, { loanId: second, status: "approved" }),
    ).rejects.toThrow("Another approved loan overlaps");
  });
});

describe("loan state machine", () => {
  test("requested -> approved -> returned by the lender", async () => {
    const { alice, bob, toolId } = await world();
    const loanId = await bob.as.mutation(api.loans.request, {
      toolId,
      startDate: addDays(0),
      endDate: addDays(2),
    });
    await expect(
      alice.as.mutation(api.loans.updateStatus, { loanId, status: "returned" }),
    ).rejects.toThrow("A requested loan cannot become returned.");

    await alice.as.mutation(api.loans.updateStatus, { loanId, status: "approved" });
    const [onLoan] = await bob.as.query(api.tools.list, {});
    expect(onLoan.onLoanUntil).toBe(addDays(2));

    await alice.as.mutation(api.loans.updateStatus, { loanId, status: "returned" });
    const [loan] = await alice.as.query(api.loans.incoming, {});
    expect(loan.status).toBe("returned");
    expect(loan.returnedAt).toBeTypeOf("number");
  });

  test("final states cannot be changed", async () => {
    const { alice, bob, toolId } = await world();
    const loanId = await bob.as.mutation(api.loans.request, {
      toolId,
      startDate: addDays(1),
      endDate: addDays(2),
    });
    await bob.as.mutation(api.loans.updateStatus, { loanId, status: "cancelled" });
    await expect(
      alice.as.mutation(api.loans.updateStatus, { loanId, status: "approved" }),
    ).rejects.toThrow("A cancelled loan cannot become approved.");
  });

  test("every status change enqueues one notification for the right person", async () => {
    const { t, alice, bob, toolId } = await world();
    const loanId = await bob.as.mutation(api.loans.request, {
      toolId,
      startDate: addDays(1),
      endDate: addDays(2),
    });
    await alice.as.mutation(api.loans.updateStatus, { loanId, status: "declined" });

    const deliveries = await t.run((ctx) => ctx.db.query("webhookDeliveries").collect());
    expect(deliveries.map((d) => [d.eventType, d.payload.recipient.firstName])).toEqual([
      ["loan.requested", "Alice"],
      ["loan.declined", "Bob"],
    ]);
  });
});

describe("deleting tools", () => {
  test("a tool on an approved loan cannot be deleted until returned", async () => {
    const { t, alice, bob, toolId } = await world();
    const loanId = await insertLoan(t, {
      toolId,
      borrowerId: bob.userId,
      lenderId: alice.userId,
      startDate: addDays(0),
      endDate: addDays(1),
      status: "approved",
    });
    await expect(alice.as.mutation(api.tools.remove, { toolId })).rejects.toThrow(
      "Mark it returned before removing it.",
    );
    await alice.as.mutation(api.loans.updateStatus, { loanId, status: "returned" });
    await alice.as.mutation(api.tools.remove, { toolId });
    expect(await alice.as.query(api.tools.mine, {})).toEqual([]);
  });
});
