/**
 * The address check's one follow-up note (migration 0020). Run from a shell
 * with the service key, never from the browser:
 *
 *   export NEXT_PUBLIC_SUPABASE_URL=...  SUPABASE_SERVICE_ROLE_KEY=...  RESEND_API_KEY=...
 *
 *   npx tsx scripts/coverage-notify.ts            # dry run: who would get "we can model your area now"
 *   npx tsx scripts/coverage-notify.ts --send     # send those notes
 *   npx tsx scripts/coverage-notify.ts --open     # dry run for the day reports open to everyone
 *   npx tsx scripts/coverage-notify.ts --open --send
 *
 * It runs the address check again for every block someone asked about (the
 * same code as /check), and writes only to people who ticked the box or used
 * "Tell me when you can model it", only once (notified_at), and only when the
 * check now says yes. Run it after USGS adds lidar, after the coverage rules
 * change, or monthly. Kyle, 29 Nov 2026: "add the we can cover you now thing".
 */

import { createClient } from "@supabase/supabase-js";
import { checkCoverage } from "../src/lib/coverage/check";
import { followUpFor, type LeadRow } from "../src/lib/coverage/lead";
import { parsePlaceSlug } from "../src/lib/place/coords";
import { sendEmail } from "../src/lib/email";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://sparclabs.co";

async function main() {
  const args = process.argv.slice(2);
  const send = args.includes("--send");
  const mode = args.includes("--open") ? "open" : "covered";
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.");
    process.exitCode = 2;
    return;
  }
  if (send && !process.env.RESEND_API_KEY) {
    console.error("Set RESEND_API_KEY to send.");
    process.exitCode = 2;
    return;
  }
  const db = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await db
    .from("coverage_leads")
    .select("id, email, place_slug, verdict, wants_updates, notified_at, unsubscribe_token")
    .eq("wants_updates", true)
    .is("notified_at", null)
    .is("unsubscribed_at", null);
  if (error) throw error;
  const rows = (data ?? []) as LeadRow[];

  // One check per block, however many people asked about it.
  const blocks = [...new Set(rows.map((r) => r.place_slug).filter((s): s is string => !!s))];
  const answers = new Map<string, Awaited<ReturnType<typeof checkCoverage>>>();
  for (const slug of blocks) {
    const p = parsePlaceSlug(slug);
    if (p) answers.set(slug, await checkCoverage(p));
  }

  let due = 0;
  let sent = 0;
  for (const row of rows) {
    const a = row.place_slug ? answers.get(row.place_slug) : undefined;
    if (!a) continue;
    const reason = followUpFor(row, a.canOrder, mode);
    if (!reason) continue;
    due++;
    console.log(`${send ? "send" : "would send"}  ${reason.padEnd(11)}  ${row.place_slug}  ${row.email}`);
    if (!send) continue;
    const q = `place=${encodeURIComponent(row.place_slug!)}`;
    const r = await sendEmail({
      to: row.email,
      template: "coverage-now",
      props: {
        reason,
        where: a.where ?? undefined,
        orderUrl: `${SITE}/report/buy?${q}`,
        checkUrl: `${SITE}/check?${q}`,
        sampleUrl: `${SITE}/report/sample`,
        unsubscribeUrl: `${SITE}/check/forget?token=${row.unsubscribe_token}`,
      },
      refId: `coverage-now-${row.id}`,
    });
    if (!r.ok) {
      console.error(`  not sent: ${r.error}`);
      continue;
    }
    await db.from("coverage_leads").update({ notified_at: new Date().toISOString(), verdict: a.verdict, updated_at: new Date().toISOString() }).eq("id", row.id);
    sent++;
  }
  console.log(`\n${rows.length} waiting for a note, ${blocks.length} blocks checked, ${due} due${send ? `, ${sent} sent` : " (dry run; add --send)"}.`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
