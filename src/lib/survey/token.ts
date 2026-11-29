import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * The survey link's token: an HMAC of the order id, so a buyer can answer
 * from the email without signing in, and nobody can answer for an order they
 * were not sent. Pure (takes the secret), so it is tested without settings.
 */
export function surveyToken(secret: string, orderId: string): string {
  return createHmac("sha256", `survey-v1:${secret}`).update(orderId.toLowerCase()).digest("base64url").slice(0, 32);
}

export function surveyTokenOk(secret: string, orderId: string, token: unknown): boolean {
  if (typeof token !== "string" || token.length !== 32) return false;
  const want = Buffer.from(surveyToken(secret, orderId));
  const got = Buffer.from(token);
  return want.length === got.length && timingSafeEqual(want, got);
}

export const ORDER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
