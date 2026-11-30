import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/safe-redirect";

export const runtime = "nodejs";

// OAuth + magic-link callback. Exchanges ?code= for a session cookie, then
// redirects to ?next=.
//
// The old ?desktop=1 branch, which handed the (already spent) code on to the
// legacy Tauri app over sparc://, is gone (back-end review W20, 29 November
// 2026): nothing calls it, and a one-shot code must not travel further once
// exchanged here.
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("next"), "/account");

  if (!code) {
    return NextResponse.redirect(new URL("/login?error=missing_code", req.url));
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.session) {
    return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(error?.message ?? "exchange_failed")}`, req.url));
  }

  return NextResponse.redirect(new URL(next, req.url));
}
