import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { isSameOrigin } from "@/lib/require-same-origin";
import { checkRateLimit } from "@/lib/rate-limit";
import { SITE_URL } from "@/lib/brand";
import { paymentProvider, type LotBand } from "@/lib/payments";

export const runtime = "nodejs";

// POST from "Pay and open the report" on /account/reports. Only for the
// buyer's own order, and only once the report is finished and the saved card
// failed (status payment_failed). Sends them to a Stripe Checkout page with
// Stripe Tax; the report unlocks on payment_intent.succeeded (the webhook).
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const back = (error?: string) =>
    NextResponse.redirect(new URL(`/account/reports${error ? `?error=${error}` : ""}`, req.url), { status: 303 });

  if (!isSameOrigin(req)) return NextResponse.json({ error: "cross-origin" }, { status: 403 });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "not found" }, { status: 404 });

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent("/account/reports")}`, req.url), { status: 303 });

  const rl = await checkRateLimit("apiWrite", `report-pay:${user.id}`);
  if (!rl.ok) return back("pay");

  // Read through the buyer's own session: row level security returns only
  // their rows. The provider's ids are not readable from the buyer's session
  // (migration 0022), so they come from the service role once ownership is known.
  const { data: mine } = await supabase
    .from("report_orders")
    .select("id,user_id,status,charge_attempts")
    .eq("id", id)
    .maybeSingle<{ id: string; user_id: string; status: string; charge_attempts: number }>();
  if (!mine || mine.user_id !== user.id) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (mine.status !== "payment_failed") return back();

  const admin = createSupabaseAdminClient();
  const { data: o } = await admin
    .from("report_orders")
    .select("id,status,provider_customer_id,pay_session_id,charge_attempts,rush_fee_cents,lot_band,lot_fee_cents")
    .eq("id", mine.id)
    .maybeSingle<{ id: string; status: string; provider_customer_id: string | null; pay_session_id: string | null; charge_attempts: number; rush_fee_cents: number | null; lot_band: LotBand | null; lot_fee_cents: number | null }>();
  if (!o || o.status !== "payment_failed" || !o.provider_customer_id) return back();

  const provider = paymentProvider();
  if (!provider.configured()) return back("pay");
  try {
    // One open pay link per order (back-end review W2): close the last one
    // first. If it turns out to be paid already, the webhook is unlocking the
    // report; send the buyer back to watch it arrive rather than pay again.
    if (o.pay_session_id && (await provider.expireSession(o.pay_session_id)) === "complete") {
      return NextResponse.redirect(new URL(`/account/reports?paying=${o.id}`, req.url), { status: 303 });
    }
    const link = await provider.createPayLink({
      orderId: o.id,
      userId: user.id,
      customerId: o.provider_customer_id,
      attempt: o.charge_attempts,
      // Set at delivery: the rush fee when the rush was on time, 0 when we were late.
      rushFeeCents: o.rush_fee_cents ?? 0,
      // Set at delivery too: the confirmed lot band and its fee (D85).
      lotBand: o.lot_band ?? "standard",
      lotFeeCents: o.lot_fee_cents ?? 0,
      successUrl: `${SITE_URL}/account/reports?paying=${o.id}`,
      cancelUrl: `${SITE_URL}/account/reports`,
    });
    // Kept so the deliver step and a cancel can expire it before charging again.
    const { error } = await admin.from("report_orders").update({ pay_session_id: link.sessionId }).eq("id", o.id).eq("status", "payment_failed");
    if (error) console.error("[reports/pay] session id not stored (is migration 0022 applied?):", error);
    return NextResponse.redirect(link.url, { status: 303 });
  } catch (err) {
    console.error("[reports/pay] checkout failed:", err);
    return back("pay");
  }
}
