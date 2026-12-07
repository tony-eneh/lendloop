import type { Doc } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";

type NewEvent = Omit<Doc<"automationEvents">, "_id" | "_creationTime" | "createdAt">;

/**
 * Inserts an automation event unless one with the same idempotency key exists.
 * Retried write-backs therefore succeed without creating duplicates.
 */
export async function insertEventOnce(ctx: MutationCtx, event: NewEvent) {
  const existing = await ctx.db
    .query("automationEvents")
    .withIndex("by_idempotency_key", (q) => q.eq("idempotencyKey", event.idempotencyKey))
    .unique();
  if (existing) return { created: false, id: existing._id };
  const id = await ctx.db.insert("automationEvents", { ...event, createdAt: Date.now() });
  return { created: true, id };
}
