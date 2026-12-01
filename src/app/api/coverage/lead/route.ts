// POST /api/coverage/lead  { email, slug, updates }  ->  { ok } | { error }
//
// The address check's email opt-in (migration 0020). The check is run again
// here on the rounded block, so the email says what the site would say, not
// what a browser claims. One row per email: asking again updates it. The
// result goes out once; a later note goes only to someone who ticked the box.

import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";
import { isSameOrigin } from "@/lib/require-same-origin";
import { withinLimit } from "@/lib/request-count";
import { SITE_URL } from "@/lib/brand";
import { sendEmail } from "@/lib/email";
import { checkCoverage } from "@/lib/coverage/check";
import { checkLead, LEAD_ERRORS, NOTIFY_CONSENT, UPDATES_CONSENT } from "@/lib/coverage/lead";
import { parsePlaceSlug } from "@/lib/place/coords";

export const runtime = "nodejs";
const NO_STORE = { "Cache-Control": "no-store" };
const fail = (status: number, error: string) => NextResponse.json({ error }, { status, headers: NO_STORE });

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return fail(403, "This request did not come from the site.");
  const rl = await checkRateLimit("publicForm", `coverage-lead:${clientIp(req)}`);
  if (!rl.ok) return fail(429, LEAD_ERRORS.busy);

  let body: unknown = null;
  try {
    body = await req.json();
  } catch {
    /* checkLead refuses it */
  }
  const checked = checkLead(body);
  if (!checked.ok) return fail(400, LEAD_ERRORS[checked.error]);
  const lead = checked.value;
  // Per address, not only per IP (S2): the counter is keyed on a hash of the email.
  let perAddressOk = true;
  try {
    perAddressOk = await withinLimit(createSupabaseAdminClient(), "leadEmail", `email:${lead.email.toLowerCase()}`);
  } catch {
    /* not configured: the insert below fails the same way */
  }
  if (!perAddressOk) return fail(429, LEAD_ERRORS.busy);

  const result = await checkCoverage(parsePlaceSlug(lead.placeSlug)!);
  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("coverage_leads")
      .upsert(
        {
          email: lead.email,
          place_slug: lead.placeSlug,
          verdict: result.verdict,
          wants_updates: lead.wantsUpdates,
          consent_text: lead.wantsUpdates ? (result.canOrder ? UPDATES_CONSENT : NOTIFY_CONSENT) : null,
          unsubscribed_at: null,
          notified_at: null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "email" },
      )
      .select("id, unsubscribe_token")
      .single<{ id: string; unsubscribe_token: string }>();
    if (error || !data) throw error ?? new Error("no row");

    const q = `place=${encodeURIComponent(lead.placeSlug)}`;
    void sendEmail({
      to: lead.email,
      template: "coverage-check",
      props: {
        headline: result.headline,
        detail: result.detail,
        timing: result.timing,
        teaser: result.teaser ?? undefined,
        where: result.where ?? undefined,
        canOrder: result.canOrder,
        wantsUpdates: lead.wantsUpdates,
        orderUrl: `${SITE_URL}/report/buy?${q}`,
        sampleUrl: `${SITE_URL}/report/sample`,
        blockUrl: `${SITE_URL}/place/${encodeURIComponent(lead.placeSlug)}`,
        unsubscribeUrl: `${SITE_URL}/check/forget?token=${data.unsubscribe_token}`,
      },
      refId: `coverage-check-${data.id}-${Date.now()}`,
    }).catch(() => {});
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  } catch (err) {
    console.error("[coverage/lead] save failed:", err);
    return fail(500, LEAD_ERRORS.save);
  }
}
