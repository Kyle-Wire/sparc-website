// POST /api/coverage/inquiry  { kind, email, name, organization, message, slug, useTag }  ->  { ok } | { error }
//
// Where "We only cover homes right now" leads (migration 0026). Saves the
// note and tells the inbox. Nothing is sent to the person from here: Kyle
// writes back himself. A filled-in "website" field is a bot: it is thanked
// and nothing is saved.

import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";
import { isSameOrigin } from "@/lib/require-same-origin";
import { checkInquiry, INQUIRY_ERRORS, INQUIRY_KINDS, type InquiryInput } from "@/lib/coverage/inquiry";
import { trackServerEvent } from "@/lib/funnel/track";

export const runtime = "nodejs";
const NO_STORE = { "Cache-Control": "no-store" };
const fail = (status: number, error: string) => NextResponse.json({ error }, { status, headers: NO_STORE });

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return fail(403, "This request did not come from the site.");
  const rl = await checkRateLimit("publicForm", `coverage-inquiry:${clientIp(req)}`);
  if (!rl.ok) return fail(429, INQUIRY_ERRORS.busy);

  let body: unknown = null;
  try {
    body = await req.json();
  } catch {
    /* checkInquiry refuses it */
  }
  if (body && typeof (body as { website?: unknown }).website === "string" && (body as { website: string }).website.trim()) {
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  }
  const checked = checkInquiry(body);
  if (!checked.ok) return fail(400, INQUIRY_ERRORS[checked.error]);
  const q = checked.value;

  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("project_inquiries")
      .insert({
        kind: q.kind,
        email: q.email,
        name: q.name,
        organization: q.organization,
        message: q.message,
        place_slug: q.placeSlug,
        use_tag: q.useTag,
      })
      .select("id")
      .single<{ id: string }>();
    if (error || !data) throw error ?? new Error("no row");
    void notify(q, data.id).catch(() => {});
    trackServerEvent("lead", { source: "project_inquiry", kind: q.kind }, req);
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  } catch (err) {
    console.error("[coverage/inquiry] save failed:", err);
    return fail(500, INQUIRY_ERRORS.save);
  }
}

/** A plain note to the inbox (the waitlist's pattern): the person's own words. */
async function notify(q: InquiryInput, id: string) {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.INQUIRY_NOTIFY_EMAIL || process.env.WAITLIST_NOTIFY_EMAIL;
  if (!key || !to) return;
  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: "SPARC Labs <hello@sparclabs.co>",
      to: [to],
      reply_to: q.email,
      subject: `${q.kind === "home" ? "Homes-only check: says it is a home" : "Project inquiry"}${q.organization ? ` · ${q.organization}` : ""}`.slice(0, 180),
      text: [
        INQUIRY_KINDS[q.kind],
        "",
        q.message,
        "",
        `From: ${q.name ?? "(no name)"} <${q.email}>`,
        `Organization: ${q.organization ?? "-"}`,
        `Block: ${q.placeSlug ?? "-"} (rounded, about 110 m)`,
        `OpenStreetMap tag the check found: ${q.useTag ?? "-"}`,
        `Inquiry id: ${id}`,
      ].join("\n"),
    }),
  });
}
