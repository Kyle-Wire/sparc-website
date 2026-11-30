/**
 * The partner program (migration 0016, docs/partners.md). Run from a shell
 * with the service key, never from the browser:
 *
 *   export NEXT_PUBLIC_SUPABASE_URL=...  SUPABASE_SERVICE_ROLE_KEY=...
 *
 *   npx tsx scripts/partners.ts                        # applications waiting, then active partners with counts
 *   npx tsx scripts/partners.ts approve <id> [code]    # give a link (code made from the name unless given)
 *   npx tsx scripts/partners.ts decline <id> [why]     # say no; they may apply again later
 *   npx tsx scripts/partners.ts pause <code|id> [why]  # the link stops counting and stops remembering
 *   npx tsx scripts/partners.ts resume <code|id>
 *   npx tsx scripts/partners.ts close <code|id> [why]  # ends it; the code is never reused
 *   npx tsx scripts/partners.ts stats [days]           # visits and delivered reports per partner (default 30 days).
 *                                                      # For Kyle only: partners never see counts (legal/research2 C2, P3).
 *
 * Nothing here pays, credits or emails anyone. Approving prints the note to
 * send the partner yourself, with their link. Close a partner who asks us to
 * change or hold back a finding, or who is paid by anyone for sending clients
 * to us: that is the pledge.
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { CODE_RE, KIND_LABELS, cleanCode, makeCode, type PartnerKind } from "../src/lib/partners/rules";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://sparclabs.co";
const USAGE = `npx tsx scripts/partners.ts [list]
npx tsx scripts/partners.ts approve <id> [code]
npx tsx scripts/partners.ts decline <id> [why]
npx tsx scripts/partners.ts pause|resume|close <code|id> [why]
npx tsx scripts/partners.ts stats [days]`;

interface Partner {
  id: string;
  code: string | null;
  status: string;
  kind: PartnerKind;
  name: string;
  email: string;
  organization: string | null;
  area: string | null;
  licence: string | null;
  note: string | null;
  show_name: boolean;
  created_at: string;
}

function admin(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.");
    process.exit(2);
  }
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function find(db: SupabaseClient, ref: string): Promise<Partner> {
  const q = db.from("partners").select("*");
  const { data, error } = await (UUID.test(ref) ? q.eq("id", ref) : q.eq("code", cleanCode(ref) ?? "")).maybeSingle<Partner>();
  if (error) throw error;
  if (!data) {
    console.error(`No partner ${ref}.`);
    process.exit(1);
  }
  return data;
}

async function setStatus(db: SupabaseClient, p: Partner, status: string, note: string | null) {
  const { error } = await db
    .from("partners")
    .update({ status, status_note: note, updated_at: new Date().toISOString() })
    .eq("id", p.id);
  if (error) throw error;
  console.log(`${p.name} (${p.code ?? p.id}) is now ${status}.`);
}

const line = (p: Partner) =>
  `${p.code ?? p.id.slice(0, 8)}  ${p.status.padEnd(8)} ${KIND_LABELS[p.kind]} · ${p.name}${p.organization ? `, ${p.organization}` : ""}${p.area ? ` · ${p.area}` : ""}`;

async function main() {
  const [cmd = "list", ...args] = process.argv.slice(2);
  const db = admin();

  if (cmd === "list") {
    const { data, error } = await db.from("partners").select("*").in("status", ["applied", "active", "paused"]).order("created_at");
    if (error) throw error;
    const rows = (data ?? []) as Partner[];
    const waiting = rows.filter((p) => p.status === "applied");
    console.log(`${waiting.length} application(s) waiting:`);
    for (const p of waiting) {
      console.log(`  ${p.id}  ${KIND_LABELS[p.kind]} · ${p.name} <${p.email}>${p.organization ? ` · ${p.organization}` : ""}${p.area ? ` · ${p.area}` : ""}`);
      if (p.licence) console.log(`    license: ${p.licence}`);
      if (p.note) console.log(`    note: ${p.note.replace(/\s+/g, " ").slice(0, 300)}`);
    }
    console.log(`\nPartners:`);
    for (const p of rows.filter((x) => x.status !== "applied")) console.log(`  ${line(p)}`);
    return;
  }

  if (cmd === "approve") {
    const [id, wanted] = args;
    if (!id) throw new Error(USAGE);
    const p = await find(db, id);
    if (p.status !== "applied" && p.status !== "paused") {
      console.error(`${p.name} is ${p.status}; only an application can be approved.`);
      process.exit(1);
    }
    let code = p.code ?? (wanted ? cleanCode(wanted) : null);
    if (wanted && !CODE_RE.test(wanted.toLowerCase())) {
      console.error("A code is 4 to 16 lower-case letters and digits.");
      process.exit(1);
    }
    for (let i = 0; !code && i < 20; i++) {
      const c = makeCode(p.name);
      const { data } = await db.from("partners").select("id").eq("code", c).maybeSingle();
      if (!data) code = c;
    }
    const { error } = await db
      .from("partners")
      .update({ status: "active", code, approved_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq("id", p.id);
    if (error) throw error;
    const link = `${SITE}/r/${code}`;
    console.log(`Approved ${p.name}. Link: ${link}\n`);
    console.log(`--- note to send ${p.email} yourself ---`);
    console.log(`Hi ${p.name.split(/\s+/)[0]},

Your SPARC Labs partner link is ready: ${link}
(To land on the sample report instead: ${link}?to=/report/sample)

Sign in at ${SITE}/account/partner with this email. For clients who tick the box, it shows their first name and the day their report is ready, nothing more.

When you mention us, the approved words are on ${SITE}/partners: tell clients it is optional and that you are not paid.

Nobody is paid for recommending us, in either direction, and no finding ever changes. Thank you for sending people to the truth about their block.

Kyle, SPARC Labs`);
    return;
  }

  if (cmd === "decline") {
    const [id, ...why] = args;
    if (!id) throw new Error(USAGE);
    await setStatus(db, await find(db, id), "declined", why.join(" ") || null);
    return;
  }

  if (cmd === "pause" || cmd === "resume" || cmd === "close") {
    const [ref, ...why] = args;
    if (!ref) throw new Error(USAGE);
    const p = await find(db, ref);
    if (cmd === "resume" && p.status !== "paused") {
      console.error(`${p.name} is ${p.status}, not paused.`);
      process.exit(1);
    }
    await setStatus(db, p, cmd === "pause" ? "paused" : cmd === "resume" ? "active" : "closed", why.join(" ") || null);
    return;
  }

  if (cmd === "stats") {
    const days = Number(args[0] ?? 30);
    const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
    const { data } = await db.from("partners").select("*").in("status", ["active", "paused", "closed"]).order("name");
    console.log(`Last ${days} days (since ${since}):`);
    console.log("code              visits  orders  delivered  shared");
    for (const p of (data ?? []) as Partner[]) {
      const [v, o] = await Promise.all([
        db.from("partner_visits").select("visits").eq("partner_id", p.id).gte("day", since),
        db.from("report_orders").select("status, share_status_with_partner, created_at").eq("partner_id", p.id).gte("created_at", since),
      ]);
      const visits = ((v.data ?? []) as { visits: number }[]).reduce((a, b) => a + b.visits, 0);
      const orders = (o.data ?? []) as { status: string; share_status_with_partner: boolean }[];
      const placed = orders.filter((x) => !["awaiting_card", "awaiting_payment", "abandoned"].includes(x.status)).length;
      const done = orders.filter((x) => x.status === "delivered").length;
      const shared = orders.filter((x) => x.share_status_with_partner).length;
      console.log(`${(p.code ?? "-").padEnd(16)}  ${String(visits).padStart(6)}  ${String(placed).padStart(6)}  ${String(done).padStart(9)}  ${String(shared).padStart(6)}   ${p.name}`);
    }
    return;
  }

  console.error(USAGE);
  process.exit(2);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
