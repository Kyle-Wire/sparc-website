// Server only: imports the service-role database client.
import { after, type NextRequest } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { clientIp } from "@/lib/rate-limit";
import { cleanPath, cleanProps, isBot, type FunnelEvent } from "./events";
import { nyDay, visitorHash } from "./hash";

/**
 * Count one funnel moment. Never throws, never slows the answer: the write
 * runs after the response (next/server `after`), or straight away when there
 * is no request in flight (scripts). With no database settings (local builds,
 * previews without the service key) it does nothing.
 *
 * Usage, in a route handler:
 *   trackServerEvent("checkout_start", {}, req);
 *   trackServerEvent("coverage_check", { covered: true, verdict: "yes" }, req);
 */
export function trackServerEvent(
  event: FunnelEvent,
  props: Record<string, unknown> = {},
  req?: NextRequest | Request,
  extra: { path?: string | null; source?: string | null } = {},
): void {
  const ua = req?.headers.get("user-agent") ?? null;
  // Requests with a browser must look like one; scripts (no request) are trusted.
  if (req && isBot(ua)) return;
  if (req && honoursOptOut(req)) return;
  const row = {
    event,
    path: extra.path === undefined ? null : cleanPath(extra.path),
    source: extra.source ?? null,
    visitor: req ? visitorFor(req as NextRequest, ua ?? "") : null,
    props: cleanProps(props),
  };
  const work = async () => {
    try {
      if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return;
      const { error } = await createSupabaseAdminClient().from("funnel_events").insert(row);
      if (error) console.error("[funnel] insert failed:", error.message);
    } catch (err) {
      console.error("[funnel] insert failed:", err instanceof Error ? err.message : err);
    }
  };
  try {
    after(work);
  } catch {
    void work();
  }
}

/** Global Privacy Control or Do Not Track: we count nothing for that person. */
export function honoursOptOut(req: Request): boolean {
  return req.headers.get("sec-gpc") === "1" || req.headers.get("dnt") === "1";
}

function visitorFor(req: NextRequest, ua: string): string | null {
  const secret = process.env.FUNNEL_HASH_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) return null;
  return visitorHash(secret, nyDay(new Date()), clientIp(req), ua);
}
