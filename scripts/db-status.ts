/**
 * Which migrations the database has (back-end review W12). Read-only.
 *
 *   export NEXT_PUBLIC_SUPABASE_URL=...  SUPABASE_SERVICE_ROLE_KEY=...
 *   npm run db:status
 *
 * Exit 0 when nothing is missing, 1 when something is (drift), 2 when it
 * cannot ask. src/lib/ops/migrations.ts says how each migration is checked.
 * Point it at Preview's database first; it only reads, but it is the
 * production keys that matter most.
 */

import { readdirSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { PROBES, drift, isMissing, statusRows, type State } from "../src/lib/ops/migrations";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.");
    process.exitCode = 2;
    return;
  }
  const db = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const files = readdirSync(new URL("../supabase/migrations/", import.meta.url));
  const probe: Record<string, State> = {};
  for (const [n, p] of Object.entries(PROBES)) {
    const { error } = await db.from(p.table).select(p.columns).limit(0);
    probe[n] = !error ? "applied" : isMissing(error.code, error.message) ? "missing" : "error";
  }
  const m = await db.from("schema_marks").select("migration");
  const marks = m.error ? [] : (m.data ?? []).map((r: { migration: string }) => r.migration);
  const rows = statusRows(files, probe, marks);
  console.log(`Database: ${new URL(url).host}\n`);
  for (const r of rows) console.log(`${r.state.padEnd(8)} ${r.file.padEnd(42)} ${r.how}`);
  const d = drift(rows);
  console.log(d.length ? `\n${d.join("\n")}` : "\nNo drift: every migration with a check is applied.");
  process.exitCode = d.length ? 1 : 0;
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 2;
});
