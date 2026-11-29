/**
 * Signed links in lifecycle emails: unsubscribe without signing in. The token
 * is an HMAC of the user id under EMAIL_LINK_SECRET, so no row is needed
 * before the link is sent, and a link cannot be made for someone else.
 * Server only.
 */

import { createHmac, timingSafeEqual } from "node:crypto";

function secret(env: Record<string, string | undefined>): string {
  const s = env.EMAIL_LINK_SECRET;
  if (!s || s.length < 16) throw new Error("Set EMAIL_LINK_SECRET (16+ characters) to sign email links.");
  return s;
}

export function unsubscribeToken(userId: string, env: Record<string, string | undefined> = process.env): string {
  return createHmac("sha256", secret(env)).update(`unsubscribe:${userId}`).digest("base64url").slice(0, 32);
}

export function unsubscribeValid(userId: string, token: string, env: Record<string, string | undefined> = process.env): boolean {
  if (!/^[0-9a-f-]{36}$/i.test(userId) || typeof token !== "string") return false;
  const want = Buffer.from(unsubscribeToken(userId, env));
  const got = Buffer.from(token);
  return want.length === got.length && timingSafeEqual(want, got);
}

export function unsubscribeUrl(site: string, userId: string, env: Record<string, string | undefined> = process.env): string {
  return `${site}/email/unsubscribe?u=${encodeURIComponent(userId)}&t=${unsubscribeToken(userId, env)}`;
}

/** The referral link (thread "Build a referral partner program"): the plain sample page, campaign tags only. */
export function referralShareUrl(site: string): string {
  return `${site}/report/sample?utm_source=email&utm_medium=lifecycle&utm_campaign=referral-ask`;
}

/** The URL mail apps POST to for one-click unsubscribe (RFC 8058, List-Unsubscribe). */
export function oneClickUrl(site: string, userId: string, env: Record<string, string | undefined> = process.env): string {
  return `${site}/api/email/unsubscribe?u=${encodeURIComponent(userId)}&t=${unsubscribeToken(userId, env)}`;
}
