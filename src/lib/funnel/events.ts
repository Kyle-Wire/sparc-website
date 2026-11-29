/**
 * What the funnel counts, and how a raw request is boiled down before it is
 * kept. Pure, so it is tested without a server (events.test.ts).
 *
 * The rule: keep the least that answers "where do people drop off?". A page
 * path with no query string, the host that sent the visitor (or a utm_source),
 * and a daily hash in place of the person. Never an address, an IP, an
 * account id or a full referring URL. See docs/analytics.md.
 */

export const EVENTS = [
  "visit",
  "address_check",
  "coverage_check",
  "lead",
  "checkout_start",
  "waitlist_join",
  "survey_open",
  "email_sent",
  "home_note",
] as const;
export type FunnelEvent = (typeof EVENTS)[number];

/** Only page views come from the browser; every other event is recorded by the server where it happens. */
export const BROWSER_EVENTS: readonly FunnelEvent[] = ["visit"];

export function isEvent(x: unknown): x is FunnelEvent {
  return typeof x === "string" && (EVENTS as readonly string[]).includes(x);
}

/**
 * A path fit to keep: no query or hash, at most 200 characters, and pages that
 * name a person's own thing (an order, a survey, an account page with an id)
 * folded to a pattern. Place pages keep their slug: it is a block (three
 * decimal places, about 100 m), not a house, and it is already in the URL
 * anyone can share.
 */
export function cleanPath(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.startsWith("/")) return null;
  let p = raw.split(/[?#]/, 1)[0];
  try {
    p = decodeURIComponent(p);
  } catch {
    return null;
  }
  p = p.replace(/\/{2,}/g, "/");
  if (p.length > 1) p = p.replace(/\/$/, "");
  // Folded: anything that looks like an id.
  p = p.replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?=\/|$)/gi, "/:id");
  p = p.replace(/^\/r\/[^/]+/, "/r/:code");
  // A share link's token is its key (src/lib/share/): never kept.
  p = p.replace(/^\/s\/[^/]+/, "/s/:link");
  if (/[^\x20-\x7e]/.test(p)) return null;
  return p.slice(0, 200);
}

const SEARCH = ["google.", "bing.com", "duckduckgo.com", "search.yahoo.", "ecosia.org", "search.brave.com", "kagi.com"];

/**
 * Where the visit came from. utm_source wins (partner links set it). Else the
 * referrer's host, with "www." dropped and search engines grouped. Our own
 * site, or nothing, is "direct".
 */
export function visitSource(referrer: unknown, utmSource: unknown, siteHost: string): string {
  if (typeof utmSource === "string") {
    const u = utmSource.trim().toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 40);
    if (u) return u;
  }
  if (typeof referrer !== "string" || !referrer) return "direct";
  let host: string;
  try {
    host = new URL(referrer).hostname.toLowerCase();
  } catch {
    return "direct";
  }
  host = host.replace(/^www\./, "");
  const own = siteHost.toLowerCase().replace(/^www\./, "");
  if (!host || host === own || host === "localhost" || host.endsWith(".vercel.app")) return "direct";
  if (SEARCH.some((s) => host.includes(s))) return "search";
  return host.slice(0, 80);
}

const BOT = /bot|crawl|spider|slurp|preview|monitor|headless|lighthouse|pingdom|uptime|curl|wget|python-requests|axios|node-fetch|go-http/i;

export function isBot(userAgent: string | null | undefined): boolean {
  if (!userAgent) return true;
  return BOT.test(userAgent);
}

/** Small facts only: string, number or boolean values, short keys, at most 6 of them. */
export function cleanProps(raw: unknown): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (Object.keys(out).length >= 6) break;
    if (!/^[a-z_]{1,24}$/.test(k)) continue;
    if (typeof v === "boolean" || (typeof v === "number" && Number.isFinite(v))) out[k] = v;
    else if (typeof v === "string") out[k] = v.slice(0, 40);
  }
  return out;
}
