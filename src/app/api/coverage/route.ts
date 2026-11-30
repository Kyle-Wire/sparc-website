// POST /api/coverage  { slug }  ->  CoverageResult
//
// The free address check (src/lib/coverage). It takes the rounded block that
// /api/geocode returned, never the street address, so nothing here can keep
// or log one. Every source it asks is public and free. The browser may also
// send the geocoded point (it has it from /api/geocode); that point picks the
// building for the homes-only check and goes nowhere else.

import { NextResponse, type NextRequest } from "next/server";
import { parsePlaceSlug } from "@/lib/place/coords";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";
import { isSameOrigin } from "@/lib/require-same-origin";
import { checkCoverage } from "@/lib/coverage/check";
import { trackServerEvent } from "@/lib/funnel/track";

export const runtime = "nodejs";
const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "This request did not come from the site." }, { status: 403, headers: NO_STORE });
  const limit = await checkRateLimit("apiWrite", `coverage:${clientIp(req)}`);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many checks. Wait a minute and try again." },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(limit.retryAfterSeconds ?? 60) } },
    );
  }
  let slug = "";
  let exact: { lat: number; lon: number } | null = null;
  try {
    const body = (await req.json()) as { slug?: unknown; point?: { lat?: unknown; lon?: unknown } };
    if (typeof body.slug === "string") slug = body.slug;
    if (body.point && typeof body.point.lat === "number" && typeof body.point.lon === "number") exact = { lat: body.point.lat, lon: body.point.lon };
  } catch {
    /* falls through */
  }
  const p = parsePlaceSlug(slug);
  if (!p) return NextResponse.json({ error: "Find the address first." }, { status: 400, headers: NO_STORE });
  // The exact point only counts inside its own rounded block. It picks the
  // building for the homes-only check and is neither kept nor sent on.
  if (exact && !(Math.abs(exact.lat - p.lat) <= 0.0006 && Math.abs(exact.lon - p.lon) <= 0.0006)) exact = null;
  const result = await checkCoverage(p, exact);
  // Counted for the funnel (docs/analytics.md): the verdict only, never the block.
  trackServerEvent("coverage_check", { covered: result.verdict === "yes" || result.verdict === "new_place", verdict: result.verdict }, req);
  return NextResponse.json({ slug, ...result }, { headers: NO_STORE });
}
