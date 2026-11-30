import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient, createSupabaseAdminClient } from "@/lib/supabase/server";
import { isSameOrigin } from "@/lib/require-same-origin";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

// POST from "Stop telling them" on /account/reports. The order page promises
// "I can turn this off at any time" (legal/research2 C2, P3): this turns off
// share_status_with_partner on the buyer's own order, so the partner's page
// stops listing it. One way only: it cannot be turned back on from here.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const back = (q: string) => NextResponse.redirect(new URL(`/account/reports?${q}`, req.url), { status: 303 });

  if (!isSameOrigin(req)) return NextResponse.json({ error: "cross-origin" }, { status: 403 });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "not found" }, { status: 404 });

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent("/account/reports")}`, req.url), { status: 303 });

  const rl = await checkRateLimit("apiWrite", `partner-off:${user.id}`);
  if (!rl.ok) return back("error=partner-off");

  // Read through the buyer's own session: row level security returns only their rows.
  const { data: mine } = await supabase
    .from("report_orders")
    .select("id,user_id")
    .eq("id", id)
    .maybeSingle<{ id: string; user_id: string }>();
  if (!mine || mine.user_id !== user.id) return NextResponse.json({ error: "not found" }, { status: 404 });

  const { error } = await createSupabaseAdminClient()
    .from("report_orders")
    .update({ share_status_with_partner: false, updated_at: new Date().toISOString() })
    .eq("id", mine.id)
    .eq("user_id", user.id);
  if (error) {
    console.error("[reports/partner-off] not saved:", error);
    return back("error=partner-off");
  }
  return back("partner_off=1");
}
