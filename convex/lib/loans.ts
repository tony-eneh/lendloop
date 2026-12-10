import { ConvexError } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { enqueueLoanEvent } from "../notifications";
import { todayIso } from "./dates";

export async function loansForTool(
  ctx: QueryCtx,
  toolId: Id<"tools">,
  status: Doc<"loans">["status"],
) {
  return await ctx.db
    .query("loans")
    .withIndex("by_tool_status", (q) => q.eq("toolId", toolId).eq("status", status))
    .collect();
}

/** Current loan (approved and covering today) plus upcoming approved bookings. */
export async function availabilityFor(ctx: QueryCtx, toolId: Id<"tools">) {
  const today = todayIso();
  const approved = await loansForTool(ctx, toolId, "approved");
  const current = approved.find((l) => l.startDate <= today);
  const bookings = approved
    .filter((l) => l.endDate >= today)
    .map((l) => ({ startDate: l.startDate, endDate: l.endDate }))
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  return { onLoanUntil: current?.endDate ?? null, bookings };
}

/**
 * Deletes a tool. Tools that are currently lent out (approved, not returned)
 * cannot be deleted; pending requests are declined and their borrowers notified.
 */
export async function deleteTool(ctx: MutationCtx, tool: Doc<"tools">) {
  if ((await loansForTool(ctx, tool._id, "approved")).length > 0) {
    throw new ConvexError("This tool has an approved loan. Mark it returned before removing it.");
  }
  for (const loan of await loansForTool(ctx, tool._id, "requested")) {
    await ctx.db.patch(loan._id, { status: "declined", updatedAt: Date.now() });
    await enqueueLoanEvent(ctx, { ...loan, status: "declined" });
  }
  if (tool.imageId) await ctx.storage.delete(tool.imageId);
  await ctx.db.delete(tool._id);
}
