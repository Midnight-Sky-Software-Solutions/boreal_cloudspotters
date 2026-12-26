// See https://www.membershipcore.com/docs/webhooks#verify-the-signature
import { createHmac, timingSafeEqual } from "node:crypto";

const TOLERANCE_SECONDS = 5 * 60;

export function verifyWebhook(
  secret: string,
  rawBody: Buffer,
  timestamp: string | null,
  signature: string | null,
  nowSeconds = Math.floor(Date.now() / 1000),
): boolean {
  if (!timestamp || !/^\d+$/.test(timestamp) || !signature?.startsWith("v1=")) return false;
  if (Math.abs(nowSeconds - Number(timestamp)) > TOLERANCE_SECONDS) return false;

  const expected = Buffer.from(createHmac("sha256", secret).update(`${timestamp}.`).update(rawBody).digest("hex"));
  const received = Buffer.from(signature.slice(3));
  return received.length === expected.length && timingSafeEqual(received, expected);
}
