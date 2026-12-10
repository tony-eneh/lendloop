import { ConvexError, v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { firstName, requireUser } from "./lib/auth";
import { isIsoDate, rangesOverlap, todayIso } from "./lib/dates";
import { imageUrl } from "./lib/images";
import { loansForTool } from "./lib/loans";
import type { LoanStatus } from "./lib/constants";
import { enqueueLoanEvent } from "./notifications";
import { loanStatusValidator } from "./schema";

export const MAX_LOAN_DAYS = 30;

/**
 * The loan state machine: allowed transitions and who may perform them.
 * Anything not listed here is rejected server-side.
 */
const TRANSITIONS: Partial<Record<LoanStatus, Partial<Record<LoanStatus, "lender" | "borrower">>>> = {
  requested: { approved: "lender", declined: "lender", cancelled: "borrower" },
  approved: { returned: "lender" },
};

export const request = mutation({
  args: { toolId: v.id("tools"), startDate: v.string(), endDate: v.string() },
  handler: async (ctx, { toolId, startDate, endDate }) => {
    const user = await requireUser(ctx);
    const tool = await ctx.db.get(toolId);
    if (!tool) throw new ConvexError("Tool not found.");
    if (tool.ownerId === user._id) throw new ConvexError("You cannot borrow your own tool.");

    if (!isIsoDate(startDate) || !isIsoDate(endDate)) {
      throw new ConvexError("Dates must be valid YYYY-MM-DD dates.");
    }
    if (startDate > endDate) throw new ConvexError("Start date must be on or before end date.");
    if (startDate < todayIso()) throw new ConvexError("Start date cannot be in the past.");
    const days = (Date.parse(endDate) - Date.parse(startDate)) / 86_400_000 + 1;
    if (days > MAX_LOAN_DAYS) throw new ConvexError(`Loans are limited to ${MAX_LOAN_DAYS} days.`);

    const range = { startDate, endDate };
    const approved = await loansForTool(ctx, toolId, "approved");
    if (approved.some((loan) => rangesOverlap(loan, range))) {
      throw new ConvexError("The tool is already booked for some of those dates.");
    }
    const pending = await loansForTool(ctx, toolId, "requested");
    if (pending.some((loan) => loan.borrowerId === user._id && rangesOverlap(loan, range))) {
      throw new ConvexError("You already have a pending request for those dates.");
    }

    const loanId = await ctx.db.insert("loans", {
      toolId,
      borrowerId: user._id,
      lenderId: tool.ownerId,
      startDate,
      endDate,
      status: "requested",
      updatedAt: Date.now(),
    });
    await enqueueLoanEvent(ctx, (await ctx.db.get(loanId))!);
    return loanId;
  },
});

/** Approve, decline, cancel or mark returned, as allowed by TRANSITIONS. */
export const updateStatus = mutation({
  args: { loanId: v.id("loans"), status: loanStatusValidator },
  handler: async (ctx, { loanId, status }) => {
    const user = await requireUser(ctx);
    const loan = await ctx.db.get(loanId);
    if (!loan) throw new ConvexError("Loan not found.");

    const requiredRole = TRANSITIONS[loan.status]?.[status];
    if (!requiredRole) {
      throw new ConvexError(`A ${loan.status} loan cannot become ${status}.`);
    }
    const actorId = requiredRole === "lender" ? loan.lenderId : loan.borrowerId;
    if (actorId !== user._id) {
      throw new ConvexError(`Only the ${requiredRole} can mark this loan ${status}.`);
    }

    if (status === "approved") {
      if (loan.endDate < todayIso()) throw new ConvexError("This request has expired.");
      const approved = await loansForTool(ctx, loan.toolId, "approved");
      if (approved.some((other) => rangesOverlap(other, loan))) {
        throw new ConvexError("Another approved loan overlaps these dates.");
      }
    }

    const now = Date.now();
    const patch = { status, updatedAt: now, ...(status === "returned" ? { returnedAt: now } : {}) };
    await ctx.db.patch(loanId, patch);
    await enqueueLoanEvent(ctx, { ...loan, ...patch });
  },
});

/** Adds tool name, counterpart first name, overdue flag and automation activity. */
export async function describeLoan(ctx: QueryCtx, loan: Doc<"loans">, viewerId: Doc<"users">["_id"]) {
  const counterpartId = viewerId === loan.lenderId ? loan.borrowerId : loan.lenderId;
  const [tool, counterpart, activity] = await Promise.all([
    ctx.db.get(loan.toolId),
    ctx.db.get(counterpartId),
    ctx.db
      .query("automationEvents")
      .withIndex("by_loan", (q) => q.eq("loanId", loan._id))
      .order("desc")
      .take(5),
  ]);
  return {
    ...loan,
    toolName: tool?.name ?? "Removed tool",
    toolCategory: tool?.category ?? ("other" as const),
    toolImageUrl: tool ? await imageUrl(ctx, tool) : null,
    counterpartFirstName: counterpart ? firstName(counterpart.name) : "Unknown",
    isOverdue: loan.status === "approved" && loan.endDate < todayIso(),
    activity: activity.map(({ _id, kind, status, detail, createdAt }) => ({
      _id,
      kind,
      status,
      detail,
      createdAt,
    })),
  };
}

/** Loans where the caller is the borrower. */
export const myRequests = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", user._id))
      .order("desc")
      .take(100);
    return await Promise.all(loans.map((loan) => describeLoan(ctx, loan, user._id)));
  },
});

/** Loans on the caller's tools. */
export const incoming = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_lender", (q) => q.eq("lenderId", user._id))
      .order("desc")
      .take(100);
    return await Promise.all(loans.map((loan) => describeLoan(ctx, loan, user._id)));
  },
});
