/**
 * A per-IP request counter in the database (back-end review W9, migration
 * 0022's hit_request_count). rate-limit.ts is a no-op until Upstash is set
 * up; this is the floor that always holds, for the two public endpoints that
 * cost something per call: the waitlist (it sends an email) and /api/inspect
 * (eight upstream lookups per click).
 *
 * The IP never reaches the database: it is hashed with a server secret
 * (RATE_LIMIT_SECRET, else the service key), so a row cannot be turned back
 * into an address. Rows are swept after two days by the housekeeping cron.
 * Fails open: a database hiccup never blocks a visitor.
 */

import { createHmac } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

export const LIMITS = {
  // One person joining, fixing a typo, joining for a second address.
  waitlist: { windowSeconds: 3600, limit: 5 },
  // A visitor clicking around a map; a scraper is stopped well before it costs much.
  inspect: { windowSeconds: 600, limit: 120 },
  // The address check's email (security pass S2): one address gets at most
  // three result emails a day, whoever asks, so the form cannot be used to
  // flood someone's inbox from many IPs.
  leadEmail: { windowSeconds: 86400, limit: 3 },
} as const;
export type CountBucket = keyof typeof LIMITS;

export function hashKey(ip: string, env: Record<string, string | undefined> = process.env): string | null {
  const secret = env.RATE_LIMIT_SECRET || env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) return null;
  return createHmac("sha256", secret).update(`ip:${ip.trim().toLowerCase()}`).digest("hex").slice(0, 40);
}

/** Count this request; false means over the limit for the window. */
export async function withinLimit(admin: Pick<SupabaseClient, "rpc">, bucket: CountBucket, ip: string, env: Record<string, string | undefined> = process.env): Promise<boolean> {
  const key = hashKey(ip, env);
  if (!key || ip === "unknown") return true;
  try {
    const { windowSeconds, limit } = LIMITS[bucket];
    const { data, error } = await admin.rpc("hit_request_count", { p_bucket: bucket, p_key_hash: key, p_window_seconds: windowSeconds, p_limit: limit });
    if (error) return true;
    return data !== false;
  } catch {
    return true;
  }
}
