// Internal functions behind the signed n8n HTTP endpoints in http.ts.

import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";
import { firstName } from "./lib/auth";
import { daysBetween, todayIso } from "./lib/dates";
import { insertEventOnce } from "./lib/events";

export function reminderKey(loanId: string, day: string) {
  return `reminder:${loanId}:${day}`;
}

/**
 * Approved loans whose end date has passed and that have not been reminded today.
 * Returns only what a reminder needs: borrower first name and email, tool name, dates.
 */
export const overdueLoans = internalQuery({
  args: {},
  handler: async (ctx) => {
    const today = todayIso();
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_status_endDate", (q) => q.eq("status", "approved").lt("endDate", today))
      .take(500);

    const result = [];
    for (const loan of loans) {
      const idempotencyKey = reminderKey(loan._id, today);
      const alreadySent = await ctx.db
        .query("automationEvents")
        .withIndex("by_idempotency_key", (q) => q.eq("idempotencyKey", idempotencyKey))
        .unique();
      if (alreadySent?.status === "sent") continue;

      const [tool, borrower] = await Promise.all([
        ctx.db.get(loan.toolId),
        ctx.db.get(loan.borrowerId),
      ]);
      if (!borrower) continue;
      result.push({
        loanId: loan._id,
        idempotencyKey,
        toolName: tool?.name ?? "Removed tool",
        endDate: loan.endDate,
        daysOverdue: daysBetween(loan.endDate, today),
        borrower: { firstName: firstName(borrower.name), email: borrower.email },
      });
    }
    return { today, loans: result };
  },
});

/** Idempotent write-back of a reminder outcome from n8n. */
export const recordReminder = internalMutation({
  args: {
    loanId: v.string(),
    idempotencyKey: v.string(),
    status: v.union(v.literal("sent"), v.literal("failed")),
    detail: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const loanId = ctx.db.normalizeId("loans", args.loanId);
    if (!loanId || !(await ctx.db.get(loanId))) return { error: "Unknown loan" } as const;
    if (!args.idempotencyKey.startsWith(`reminder:${loanId}:`)) {
      return { error: "Idempotency key does not match loan" } as const;
    }
    const { created } = await insertEventOnce(ctx, {
      loanId,
      kind: "overdue_reminder",
      status: args.status,
      idempotencyKey: args.idempotencyKey,
      detail: args.detail?.slice(0, 500),
    });
    return { created } as const;
  },
});

/** Records a failed n8n execution reported by the error workflow. */
export const recordFailure = internalMutation({
  args: {
    workflow: v.string(),
    executionId: v.string(),
    node: v.optional(v.string()),
    message: v.string(),
    loanId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const loanId = args.loanId ? ctx.db.normalizeId("loans", args.loanId) : null;
    const where = args.node ? `${args.workflow} / ${args.node}` : args.workflow;
    const { created } = await insertEventOnce(ctx, {
      loanId: loanId ?? undefined,
      kind: "failure",
      status: "failed",
      idempotencyKey: `n8n-failure:${args.workflow}:${args.executionId}`,
      detail: `${where}: ${args.message}`.slice(0, 500),
    });
    return { created };
  },
});
