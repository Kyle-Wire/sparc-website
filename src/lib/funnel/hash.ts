import { createHmac } from "node:crypto";

/**
 * The daily visitor hash: HMAC-SHA256 of (New York day, IP, browser) keyed
 * with a server secret, cut to 16 hex characters. The same person on the same
 * day gives the same hash, so they count once; the next day gives a different
 * one, and without the key no hash can be turned back into an IP. The same
 * idea as Plausible's daily salt (plausible.io/data-policy).
 */
export function visitorHash(secret: string, day: string, ip: string, userAgent: string): string {
  return createHmac("sha256", `funnel-v1:${secret}`).update(`${day}\n${ip}\n${userAgent}`).digest("hex").slice(0, 16);
}

/** "2026-11-29": the day in New York, which is the day the dashboard shows. */
export function nyDay(at: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
}
