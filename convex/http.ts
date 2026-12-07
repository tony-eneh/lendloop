// Signed endpoints called by n8n. Every request must carry a valid
// X-LendLoop-Signature over `${timestamp}.${rawBody}` and a fresh timestamp.

import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import { httpAction, type ActionCtx } from "./_generated/server";
import { SIGNATURE_HEADER, TIMESTAMP_HEADER, verifySignature } from "./lib/signing";

const http = httpRouter();

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

type Body = Record<string, unknown>;

/** Wraps a handler with signature verification and JSON parsing. */
function signedAction(handler: (ctx: ActionCtx, body: Body) => Promise<Response>) {
  return httpAction(async (ctx, request) => {
    const secret = process.env.LENDLOOP_WEBHOOK_SECRET;
    if (!secret) return json({ error: "Webhook secret is not configured" }, 500);

    const rawBody = await request.text();
    const valid = await verifySignature({
      secret,
      timestamp: request.headers.get(TIMESTAMP_HEADER),
      signature: request.headers.get(SIGNATURE_HEADER),
      rawBody,
    });
    if (!valid) return json({ error: "Invalid or expired signature" }, 401);

    let body: unknown = {};
    if (rawBody) {
      try {
        body = JSON.parse(rawBody);
      } catch {
        return json({ error: "Body must be JSON" }, 400);
      }
    }
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return json({ error: "Body must be a JSON object" }, 400);
    }
    return handler(ctx, body as Body);
  });
}

const str = (value: unknown) => (typeof value === "string" && value.length > 0 ? value : undefined);

http.route({
  path: "/n8n/overdue-loans",
  method: "GET",
  handler: signedAction(async (ctx) => json(await ctx.runQuery(internal.automation.overdueLoans, {}))),
});

http.route({
  path: "/n8n/reminder-status",
  method: "POST",
  handler: signedAction(async (ctx, body) => {
    const loanId = str(body.loanId);
    const idempotencyKey = str(body.idempotencyKey);
    const status = body.status;
    if (!loanId || !idempotencyKey || (status !== "sent" && status !== "failed")) {
      return json({ error: "loanId, idempotencyKey and status (sent|failed) are required" }, 400);
    }
    const result = await ctx.runMutation(internal.automation.recordReminder, {
      loanId,
      idempotencyKey,
      status,
      detail: str(body.detail),
    });
    if ("error" in result) return json(result, 400);
    // 200 for both new and duplicate write-backs, so n8n retries are safe.
    return json({ ok: true, duplicate: !result.created });
  }),
});

http.route({
  path: "/n8n/automation-failure",
  method: "POST",
  handler: signedAction(async (ctx, body) => {
    const workflow = str(body.workflow);
    const executionId = str(body.executionId);
    const message = str(body.message);
    if (!workflow || !executionId || !message) {
      return json({ error: "workflow, executionId and message are required" }, 400);
    }
    const result = await ctx.runMutation(internal.automation.recordFailure, {
      workflow,
      executionId,
      message,
      node: str(body.node),
      loanId: str(body.loanId),
    });
    return json({ ok: true, duplicate: !result.created });
  }),
});

export default http;
