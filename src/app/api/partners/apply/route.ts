import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { isSameOrigin } from "@/lib/require-same-origin";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";
import { PLEDGE_VERSION, checkApplication } from "@/lib/partners/rules";

export const runtime = "nodejs";

// POST from the form on /partners (a plain HTML form, so it works without
// JavaScript). Saves the application as 'applied' and sends Kyle a note if
// PARTNER_NOTIFY_EMAIL (or WAITLIST_NOTIFY_EMAIL) is set. Nothing is sent to
// the applicant from here: Kyle approves by hand (scripts/partners.ts) and
// writes to them himself. A filled-in "website" field is a bot; it is told
// "thanks" and nothing is saved.
export async function POST(req: NextRequest) {
  const back = (q: Record<string, string>) => {
    const u = new URL("/partners", req.url);
    for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v);
    u.hash = "apply";
    return NextResponse.redirect(u, { status: 303 });
  };
  if (!isSameOrigin(req)) return back({ error: "origin" });

  const rl = await checkRateLimit("publicForm", `partner-apply:${clientIp(req)}`);
  if (!rl.ok) return back({ error: "rate" });

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return back({ error: "save" });
  }
  if (String(form.get("website") ?? "").trim()) return back({ applied: "1" });

  const checked = checkApplication(form);
  if (!checked.ok) return back({ error: checked.error });
  const a = checked.value;

  try {
    const admin = createSupabaseAdminClient();
    const { error } = await admin.from("partners").insert({
      kind: a.kind,
      name: a.name,
      email: a.email,
      organization: a.organization,
      licence: a.licence,
      area: a.area,
      phone: a.phone,
      note: a.note,
      show_name: a.showName,
      pledge_version: PLEDGE_VERSION,
    });
    if (error) {
      if (error.code === "23505") return back({ error: "duplicate" });
      throw error;
    }
  } catch (err) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[partners/apply] persist skipped:", err);
      return back({ applied: "1" });
    }
    console.error("[partners/apply] insert failed:", err);
    return back({ error: "save" });
  }

  void notify(a.name, a.email, a.kind, a.organization, a.area).catch(() => {});
  return back({ applied: "1" });
}

async function notify(name: string, email: string, kind: string, org: string | null, area: string | null) {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.PARTNER_NOTIFY_EMAIL ?? process.env.WAITLIST_NOTIFY_EMAIL;
  if (!key || !to) return;
  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: "SPARC Partners <partners@sparclabs.co>",
      to: [to],
      subject: `Partner application · ${kind} · ${name}`,
      text: `${name} <${email}>\n${kind}${org ? ` · ${org}` : ""}${area ? ` · ${area}` : ""}\n\nReview: npx tsx scripts/partners.ts list`,
    }),
  });
}
