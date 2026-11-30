import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";
import { PARTNER_COOKIE, PARTNER_COOKIE_MAX_AGE, cleanCode, landingPath, landingTarget } from "@/lib/partners/rules";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// A partner's link, sparclabs.co/r/<code> (docs/partners.md). It counts one
// visit, remembers the code in a first-party cookie for 60 days so a later
// order can say which partner sent the buyer, and lands on the free address check (or
// ?to=/report/sample and a few other public pages). An unknown, paused or
// closed code sets nothing and lands on the same page, so a dead flyer still
// works. The cookie changes nothing about price or report.
export async function GET(req: NextRequest, ctx: { params: Promise<{ code: string }> }) {
  const { code: raw } = await ctx.params;
  const code = cleanCode(raw);
  const to = req.nextUrl.searchParams.get("to");
  const plain = NextResponse.redirect(new URL(landingTarget(to), req.url), { status: 307 });
  if (!code) return plain;

  const rl = await checkRateLimit("publicForm", `partner-link:${clientIp(req)}`);
  let live = false;
  try {
    const admin = createSupabaseAdminClient();
    if (rl.ok) {
      const { data } = await admin.rpc("record_partner_visit", { p_code: code });
      live = !!data;
    } else {
      const { data } = await admin.from("partners").select("id").eq("code", code).eq("status", "active").maybeSingle();
      live = !!data;
    }
  } catch (err) {
    console.warn("[r] partner lookup skipped:", err);
    return plain;
  }
  if (!live) return plain;

  const res = NextResponse.redirect(new URL(landingPath(code, to), req.url), { status: 307 });
  res.cookies.set(PARTNER_COOKIE, code, {
    maxAge: PARTNER_COOKIE_MAX_AGE,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
  return res;
}
