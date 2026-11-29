// POST /api/funnel  { path, ref?, utm? }  ->  204
//
// The page-view beacon (src/components/shell/FunnelBeacon.tsx). Every other
// funnel event is counted by the server route where it happens, so this
// route takes page views only. What is kept is boiled down first
// (src/lib/funnel/events.ts): the path without its query, the referring host
// or utm_source, and a daily visitor hash. Nothing is set in the browser.

import { NextResponse, type NextRequest } from "next/server";
import { isSameOrigin } from "@/lib/require-same-origin";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";
import { cleanPath, visitSource } from "@/lib/funnel/events";
import { trackServerEvent } from "@/lib/funnel/track";

const done = () => new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return new NextResponse(null, { status: 403 });
  const limit = await checkRateLimit("apiWrite", `funnel:${clientIp(req)}`);
  if (!limit.ok) return done();

  let body: { path?: unknown; ref?: unknown; utm?: unknown } = {};
  try {
    const text = await req.text();
    if (text.length > 2000) return new NextResponse(null, { status: 413 });
    body = JSON.parse(text) as typeof body;
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const path = cleanPath(body.path);
  if (!path) return new NextResponse(null, { status: 400 });
  // The /hq dashboard and API calls are not visits.
  if (path.startsWith("/hq") || path.startsWith("/api")) return done();

  const host = req.headers.get("host") ?? "";
  trackServerEvent("visit", {}, req, { path, source: visitSource(body.ref, body.utm, host) });
  return done();
}
