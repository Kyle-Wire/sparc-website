import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { runLifecycle, sendingOn, summary } from "@/lib/lifecycle/run";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Daily (vercel.json crons, 14:00 UTC = 9 AM Eastern): the timed buyer
// emails (src/lib/lifecycle/schedule.ts). Vercel sends
// "Authorization: Bearer $CRON_SECRET". It sends only when LIFECYCLE_SEND is
// "true"; otherwise it is a dry run that lists what would go, so a deploy
// alone never mails a buyer.
function authorised(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  const got = req.headers.get("authorization") ?? "";
  if (!secret || secret.length < 16) return false;
  const want = Buffer.from(`Bearer ${secret}`);
  const have = Buffer.from(got);
  return want.length === have.length && timingSafeEqual(want, have);
}

export async function GET(req: NextRequest) {
  if (!authorised(req)) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const opts = { send: true };
  const rows = await runLifecycle(createSupabaseAdminClient(), opts);
  const live = sendingOn(opts);

  // One line to the inbox when anything was due, so a person sees what went.
  const inbox = process.env.WAITLIST_NOTIFY_EMAIL;
  const key = process.env.RESEND_API_KEY;
  if (rows.length && inbox && key) {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: process.env.RESEND_FROM ?? "SPARC Labs <hello@sparclabs.co>",
        to: [inbox],
        subject: `Buyer emails today: ${rows.filter((r) => r.sent).length} sent, ${rows.filter((r) => r.error).length} failed${live ? "" : " (dry run)"}`,
        text: summary(rows),
      }),
    }).catch(() => undefined);
  }
  return NextResponse.json({ live, count: rows.length, rows: rows.map((r) => ({ kind: r.kind, key: r.key, subject: r.subject, test: r.test, sent: r.sent, error: r.error })) });
}
