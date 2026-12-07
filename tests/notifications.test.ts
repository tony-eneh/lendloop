import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import { MAX_ATTEMPTS } from "../convex/notifications";
import { sign, signedHeaders, verifySignature } from "../convex/lib/signing";
import { addDays, drill, setup, signIn } from "./helpers";

const SECRET = "test-webhook-secret";

describe("signing helper", () => {
  test("matches a known HMAC-SHA256 vector", async () => {
    // Computed independently: hmac.new(b"test-secret", b'1700000000.{"hello":"world"}', sha256)
    expect(await sign("test-secret", "1700000000", '{"hello":"world"}')).toBe(
      "f85455a1b55ea86f7a15f5f9923d0abc4b888da84ec485f2ff358f427776beca",
    );
  });

  test("verifies its own headers and rejects tampering, wrong secrets and stale timestamps", async () => {
    const now = Date.now();
    const body = '{"loanId":"abc"}';
    const headers = await signedHeaders(SECRET, body, now);
    const args = {
      secret: SECRET,
      timestamp: headers["X-LendLoop-Timestamp"],
      signature: headers["X-LendLoop-Signature"],
      rawBody: body,
      now,
    };
    expect(await verifySignature(args)).toBe(true);
    expect(await verifySignature({ ...args, rawBody: '{"loanId":"abd"}' })).toBe(false);
    expect(await verifySignature({ ...args, secret: "other" })).toBe(false);
    expect(await verifySignature({ ...args, now: now + 6 * 60 * 1000 })).toBe(false);
    expect(await verifySignature({ ...args, signature: "not-hex" })).toBe(false);
    expect(await verifySignature({ ...args, signature: null })).toBe(false);
  });
});

describe("outbound request notification", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv("LENDLOOP_WEBHOOK_SECRET", SECRET);
    vi.stubEnv("N8N_REQUEST_WEBHOOK_URL", "https://n8n.test/webhook/lendloop/loan-events");
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  async function requestLoan() {
    const t = setup();
    const alice = await signIn(t, "Alice Lender");
    const bob = await signIn(t, "Bob Borrower");
    const toolId = await alice.as.mutation(api.tools.create, drill);
    await bob.as.mutation(api.loans.request, { toolId, startDate: addDays(1), endDate: addDays(2) });
    return { t, alice };
  }

  test("sends a signed, minimal payload and records the delivery", async () => {
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => new Response("ok"));
    vi.stubGlobal("fetch", fetchMock);
    const { t, alice } = await requestLoan();
    await t.finishAllScheduledFunctions(vi.runAllTimers);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://n8n.test/webhook/lendloop/loan-events");
    const headers = init.headers as Record<string, string>;
    const rawBody = init.body as string;
    expect(
      await verifySignature({
        secret: SECRET,
        timestamp: headers["X-LendLoop-Timestamp"],
        signature: headers["X-LendLoop-Signature"],
        rawBody,
      }),
    ).toBe(true);

    const payload = JSON.parse(rawBody);
    expect(Object.keys(payload).sort()).toEqual(
      ["endDate", "eventId", "eventType", "loanId", "recipient", "startDate", "status", "toolName"].sort(),
    );
    expect(payload.recipient).toEqual({ firstName: "Alice", email: "alice-lender@example.com" });

    const [loan] = await alice.as.query(api.loans.incoming, {});
    expect(loan.activity).toMatchObject([{ kind: "request_notification", status: "sent" }]);
  });

  test("retries with backoff and surfaces a failure after the last attempt", async () => {
    const fetchMock = vi.fn(async () => new Response("down", { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);
    const { t, alice } = await requestLoan();
    await t.finishAllScheduledFunctions(vi.runAllTimers);

    expect(fetchMock).toHaveBeenCalledTimes(MAX_ATTEMPTS);
    const [delivery] = await t.run((ctx) => ctx.db.query("webhookDeliveries").collect());
    expect(delivery).toMatchObject({ status: "failed", attempts: MAX_ATTEMPTS });

    const [loan] = await alice.as.query(api.loans.incoming, {});
    expect(loan.activity).toHaveLength(1);
    expect(loan.activity[0]).toMatchObject({ kind: "request_notification", status: "failed" });
    expect(loan.activity[0].detail).toContain("HTTP 503");
  });
});
