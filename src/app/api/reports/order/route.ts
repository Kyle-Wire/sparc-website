import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient, createSupabaseAdminClient } from "@/lib/supabase/server";
import { isSameOrigin } from "@/lib/require-same-origin";
import { confirmedEmail } from "@/lib/auth/confirmed";
import { checkRateLimit } from "@/lib/rate-limit";
import { SITE_URL } from "@/lib/brand";
import { checkoutEnabled, mayOrder, paymentProvider, REPORT, REPORT_TERMS_VERSION } from "@/lib/payments";
import { lotSizesEnabled, rushEnabled } from "@/lib/payments/catalog";
import { capacity, claimPlace, countsTestOrders, openInvite, rushPlaceFree } from "@/lib/payments/capacity";
import { tooManyAttempts } from "@/lib/payments/attempts";
import { checkOrder } from "@/lib/payments/order-input";
import { orderGuard } from "@/lib/coverage/check";
import { geocodeAddress } from "@/lib/place/census";
import { parsePlaceSlug } from "@/lib/place/coords";
import { trackServerEvent } from "@/lib/funnel/track";
import { PARTNER_COOKIE } from "@/lib/partners/rules";
import { referringPartner } from "@/lib/partners/server";

export const runtime = "nodejs";

// POST from the form on /report/buy. Writes the order (awaiting a card) and
// sends the buyer to the provider's checkout to save a card, with only the
// order's id. Nothing is charged until the report is ready (Kyle, 22 November
// 2026). The price recorded is the one the page showed, from
// src/lib/payments/catalog.ts.
export async function POST(req: NextRequest) {
  const back = (error: string, place?: string | null) => {
    const u = new URL("/report/buy", req.url);
    u.searchParams.set("error", error);
    if (place) u.searchParams.set("place", place);
    return NextResponse.redirect(u, { status: 303 });
  };

  if (!isSameOrigin(req)) return NextResponse.json({ error: "cross-origin" }, { status: 403 });
  if (!checkoutEnabled()) return back("unavailable");

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || !user.email) {
    return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent("/report/buy")}`, req.url), { status: 303 });
  }

  // Soft launch (Kyle, 22 November 2026): only invited emails may order until
  // ORDERS_OPEN is set. Checked here, not only on the page, so a hand-made
  // POST is refused too.
  // A waitlist invite (migration 0012) also lets its email order, and holds
  // a place so the weekly cap does not turn it away.
  const admin = createSupabaseAdminClient();
  // Only an email the buyer has confirmed can match the invite list (S3).
  const email = confirmedEmail(user);
  const invite = email ? await openInvite(admin, email) : null;
  if (!mayOrder(email) && !invite) return back("invite");

  const rl = await checkRateLimit("apiWrite", `report-order:${user.id}`);
  if (!rl.ok) return back("checkout");

  const form = await req.formData();
  // Rush is offered only when switched on and a rush place is free this week
  // (Kyle, 29 November 2026: 2 working days, $99, at most 2 a week).
  const rushOffered = form.get("speed") === "rush" && rushEnabled() && (await rushPlaceFree(admin));
  // Lots over 2 acres (D85, Kyle 30 November 2026) only once their Stripe Prices are set.
  const checked = checkOrder(form, undefined, rushOffered, lotSizesEnabled());
  if (!checked.ok) {
    const place = typeof form.get("place") === "string" ? String(form.get("place")) : null;
    return back(checked.error, place);
  }
  const input = checked.value;

  const provider = paymentProvider();
  if (!provider.configured()) return back("unconfigured", input.placeSlug);

  // The free address check's refusals (src/lib/coverage): outside the lower 48,
  // no 1 m lidar, or clearly not a home (Kyle, 30 Nov 2026: homes only).
  // Checked here too, so no card is saved for a report we cannot or will not
  // make. The address's own point (what the runner will model), else the block
  // from the page; an unanswered question never refuses.
  const point =
    (await geocodeAddress(input.address).then((g) => (g.ok && g.data ? g.data.point : null))) ??
    (input.placeSlug ? parsePlaceSlug(input.placeSlug) : null);
  const guard = point ? await orderGuard(point) : { refuse: null, use: null };
  if (guard.refuse) return back(guard.refuse, input.placeSlug);

  if (!invite && (await capacity(admin)).full) return back("full", input.placeSlug);
  if (await tooManyAttempts(admin, user.id)) return back("attempts", input.placeSlug);

  // The partner whose link the buyer came through (migration 0016), read from
  // our own cookie, never from the form. It changes nothing about price or
  // report; the buyer alone decides whether the partner hears it is ready.
  const partner = await referringPartner(admin, req.cookies.get(PARTNER_COOKIE)?.value).catch(() => null);

  const { data: order, error } = await admin
    .from("report_orders")
    .insert({
      user_id: user.id,
      product: REPORT.id,
      price_cents: REPORT.priceCents,
      currency: REPORT.currency,
      place_slug: input.placeSlug,
      address: input.address,
      note: input.note,
      provider: provider.id,
      // What the buyer agreed to, and when (migration 0009): the evidence if a
      // charge is ever disputed.
      terms_version: REPORT_TERMS_VERSION,
      agreed_at: new Date().toISOString(),
      inspection_deadline: input.inspectionDeadline,
      deadline_acknowledged: input.deadlineAcknowledged,
      // The buyer's answers about the house (migrations 0010, 0011), in place of the
      // City assessor's record, which is not cleared for commercial use.
      house_facts: input.houseFacts,
      // Rush (migration 0018). The fee is decided at delivery: charged when on time, dropped when late.
      rush: input.rush,
      // Lot size band (migration 0026, D85). Its fee is set at delivery, after
      // Kyle confirms the lot; never more than the band the buyer chose.
      lot_band: input.lotBand,
      partner_id: partner?.id ?? null,
      share_status_with_partner: !!partner && form.get("share_with_partner") === "yes",
      // Known now from the keys, so a test order never fills a live week
      // (migration 0022). card_saved confirms it from Stripe's event.
      test_mode: countsTestOrders(),
      // English, or English plus Spanish (migration 0021, CHI D78).
      report_language: input.reportLanguage,
      // What OpenStreetMap says is at the address (migration 0026): the order
      // runner flags "unclear" for Kyle. Tags and words only, no geometry.
      use_check: guard.use,
    })
    .select("id")
    .single<{ id: string }>();
  if (error || !order) {
    console.error("[reports/order] insert failed:", error);
    return back("checkout", input.placeSlug);
  }

  // Take the place under the lock (W18): two buyers at the last place cannot
  // both get it. An invite's place is already held.
  if (!(await claimPlace(admin, order.id, { skipCap: !!invite }))) {
    await admin.from("report_orders").update({ status: "abandoned", updated_at: new Date().toISOString() }).eq("id", order.id);
    return back("full", input.placeSlug);
  }

  // Tie the order to the invite, so the held place and the order are not both
  // counted against the cap. The invite stays open until it expires, so an
  // abandoned card page can be tried again.
  if (invite) {
    const { error: linkError } = await admin
      .from("report_waitlist")
      .update({ order_id: order.id, updated_at: new Date().toISOString() })
      .eq("id", invite.id);
    if (linkError) console.error("[reports/order] invite link failed:", linkError);
  }

  try {
    const url = await provider.createCheckout({
      orderId: order.id,
      userId: user.id,
      email: user.email,
      rush: input.rush,
      lotBand: input.lotBand,
      successUrl: `${SITE_URL}/account/reports?ordered=${order.id}`,
      cancelUrl: `${SITE_URL}/report/buy${input.placeSlug ? `?place=${input.placeSlug}` : ""}`,
    });
    // Counted for the funnel: the buyer reached the card page. Whether they
    // saved a card is read from report_orders, not from here.
    trackServerEvent("checkout_start", { invited: Boolean(invite) }, req);
    return NextResponse.redirect(url, { status: 303 });
  } catch (err) {
    console.error("[reports/order] checkout failed:", err);
    await admin.from("report_orders").update({ status: "abandoned", updated_at: new Date().toISOString() }).eq("id", order.id);
    return back("checkout", input.placeSlug);
  }
}
