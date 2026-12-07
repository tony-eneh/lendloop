// Outbound notifications: Convex -> n8n "Request notification" webhook.
// Each loan event becomes a webhookDeliveries row that is retried with
// exponential backoff by the scheduler, and every outcome is recorded.

import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { internalAction, internalMutation, internalQuery, type MutationCtx } from "./_generated/server";
import { firstName } from "./lib/auth";
import { insertEventOnce } from "./lib/events";
import { signedHeaders } from "./lib/signing";

export const MAX_ATTEMPTS = 5;
const BASE_DELAY_MS = 30_000;
const REQUEST_TIMEOUT_MS = 10_000;

/** 30s, 1m, 2m, 4m between the five attempts. */
export function retryDelayMs(attempt: number): number {
  return BASE_DELAY_MS * 2 ** (attempt - 1);
}

/** Who needs to hear about each status: lenders get new and cancelled requests. */
function recipientId(loan: Doc<"loans">) {
  return loan.status === "requested" || loan.status === "cancelled"
    ? loan.lenderId
    : loan.borrowerId;
}

/** Called inside loan mutations, so the delivery is enqueued atomically with the change. */
export async function enqueueLoanEvent(ctx: MutationCtx, loan: Doc<"loans">) {
  const [tool, recipient] = await Promise.all([
    ctx.db.get(loan.toolId),
    ctx.db.get(recipientId(loan)),
  ]);
  if (!recipient) return;

  // Data minimization: only what the workflow needs to write one message.
  const deliveryId = await ctx.db.insert("webhookDeliveries", {
    loanId: loan._id,
    eventType: `loan.${loan.status}`,
    payload: {
      loanId: loan._id,
      toolName: tool?.name ?? "Removed tool",
      status: loan.status,
      startDate: loan.startDate,
      endDate: loan.endDate,
      recipient: { firstName: firstName(recipient.name), email: recipient.email },
    },
    status: "pending",
    attempts: 0,
  });
  await ctx.scheduler.runAfter(0, internal.notifications.deliver, { deliveryId });
}

export const getDelivery = internalQuery({
  args: { deliveryId: v.id("webhookDeliveries") },
  handler: (ctx, { deliveryId }) => ctx.db.get(deliveryId),
});

export const deliver = internalAction({
  args: { deliveryId: v.id("webhookDeliveries") },
  handler: async (ctx, { deliveryId }) => {
    const delivery = await ctx.runQuery(internal.notifications.getDelivery, { deliveryId });
    if (!delivery || delivery.status !== "pending") return;

    const url = process.env.N8N_REQUEST_WEBHOOK_URL;
    const secret = process.env.LENDLOOP_WEBHOOK_SECRET;
    let error: string | undefined;

    if (!url || !secret) {
      error = "N8N_REQUEST_WEBHOOK_URL or LENDLOOP_WEBHOOK_SECRET is not configured";
    } else {
      // The delivery id doubles as the event id, so n8n can dedupe retries.
      const body = JSON.stringify({
        eventId: delivery._id,
        eventType: delivery.eventType,
        ...delivery.payload,
      });
      try {
        const response = await fetch(url, {
          method: "POST",
          headers: await signedHeaders(secret, body),
          body,
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
        if (!response.ok) error = `n8n responded with HTTP ${response.status}`;
      } catch (e) {
        error = e instanceof Error ? e.message : String(e);
      }
    }

    await ctx.runMutation(internal.notifications.recordAttempt, { deliveryId, error });
  },
});

export const recordAttempt = internalMutation({
  args: { deliveryId: v.id("webhookDeliveries"), error: v.optional(v.string()) },
  handler: async (ctx, { deliveryId, error }) => {
    const delivery = await ctx.db.get(deliveryId);
    if (!delivery || delivery.status !== "pending") return;
    const attempts = delivery.attempts + 1;
    const idempotencyKey = `notify:${delivery._id}`;

    if (!error) {
      await ctx.db.patch(deliveryId, { status: "delivered", attempts, lastError: undefined });
      await insertEventOnce(ctx, {
        loanId: delivery.loanId,
        kind: "request_notification",
        status: "sent",
        idempotencyKey,
        detail: `${delivery.payload.recipient.firstName} notified (${delivery.eventType})`,
      });
      return;
    }

    if (attempts < MAX_ATTEMPTS) {
      await ctx.db.patch(deliveryId, { attempts, lastError: error });
      await ctx.scheduler.runAfter(retryDelayMs(attempts), internal.notifications.deliver, {
        deliveryId,
      });
      return;
    }

    // Out of retries: make the failure visible on the loan instead of failing silently.
    await ctx.db.patch(deliveryId, { status: "failed", attempts, lastError: error });
    await insertEventOnce(ctx, {
      loanId: delivery.loanId,
      kind: "request_notification",
      status: "failed",
      idempotencyKey,
      detail: `${delivery.eventType} notification failed after ${attempts} attempts: ${error}`,
    });
  },
});
