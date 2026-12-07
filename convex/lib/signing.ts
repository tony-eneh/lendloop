// HMAC-SHA256 request signing shared by both directions of the n8n integration.
//
// signature = hex(HMAC_SHA256(secret, `${timestamp}.${rawBody}`))
// sent as X-LendLoop-Signature, with the unix-seconds timestamp in X-LendLoop-Timestamp.
// Uses Web Crypto so it runs in the Convex runtime, httpActions and tests alike.

export const SIGNATURE_HEADER = "X-LendLoop-Signature";
export const TIMESTAMP_HEADER = "X-LendLoop-Timestamp";
export const MAX_SKEW_SECONDS = 5 * 60;

const encoder = new TextEncoder();

function importKey(secret: string, usage: "sign" | "verify") {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    [usage],
  );
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[0-9a-f]{64}$/i.test(hex)) return null;
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

export async function sign(secret: string, timestamp: string, rawBody: string): Promise<string> {
  const key = await importKey(secret, "sign");
  const mac = await crypto.subtle.sign("HMAC", key, encoder.encode(`${timestamp}.${rawBody}`));
  return toHex(mac);
}

/** Builds the headers for an outbound signed request. */
export async function signedHeaders(secret: string, rawBody: string, now = Date.now()) {
  const timestamp = Math.floor(now / 1000).toString();
  return {
    "Content-Type": "application/json",
    [TIMESTAMP_HEADER]: timestamp,
    [SIGNATURE_HEADER]: await sign(secret, timestamp, rawBody),
  };
}

/**
 * Verifies a signed request. Rejects missing headers, timestamps outside the
 * replay window and bad signatures. crypto.subtle.verify compares in constant time.
 */
export async function verifySignature(args: {
  secret: string;
  timestamp: string | null;
  signature: string | null;
  rawBody: string;
  now?: number;
}): Promise<boolean> {
  const { secret, timestamp, signature, rawBody, now = Date.now() } = args;
  if (!secret || !timestamp || !signature || !/^\d+$/.test(timestamp)) return false;
  if (Math.abs(Math.floor(now / 1000) - Number(timestamp)) > MAX_SKEW_SECONDS) return false;
  const expected = fromHex(signature);
  if (!expected) return false;
  const key = await importKey(secret, "verify");
  return crypto.subtle.verify("HMAC", key, expected, encoder.encode(`${timestamp}.${rawBody}`));
}
