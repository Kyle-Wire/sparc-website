/**
 * What `npm run db:status` checks (back-end review W12). Migrations here have
 * been pasted into the SQL editor by hand, so Supabase's own history
 * (supabase_migrations.schema_migrations) is out of step with the files
 * (TIER1_HANDOFF.md). This asks the database what is actually there, through
 * the same API the site uses: one probe per migration that adds a table or a
 * column, and schema_marks for 0022 onward (each migration inserts its own
 * name). A migration that only changes functions, policies or constraints
 * has no probe and reads "can't tell".
 *
 * Probes only read (select ... limit 0). Nothing is called or written.
 */

export interface Probe {
  table: string;
  columns: string;
}

export const PROBES: Record<string, Probe> = {
  "0001": { table: "profiles", columns: "id" },
  "0002": { table: "profiles", columns: "profession" },
  "0006": { table: "listings", columns: "id" },
  "0007": { table: "report_orders", columns: "id,needs_review" },
  "0008": { table: "report_orders", columns: "provider_setup_id,charge_attempts" },
  "0009": { table: "report_orders", columns: "terms_version,inspection_deadline" },
  "0010": { table: "report_orders", columns: "house_facts" },
  "0012": { table: "report_waitlist", columns: "id,leave_token" },
  "0013": { table: "report_orders", columns: "progress" },
  "0016": { table: "partners", columns: "id" },
  "0022": { table: "report_orders", columns: "pay_session_id,cap_claimed_at" },
  "0024": { table: "email_log", columns: "status,template,props,attempts,next_try_at" },
};

export type State = "applied" | "missing" | "unknown" | "error";

export interface Row {
  file: string;
  state: State;
  how: string;
}

/** Postgres and PostgREST codes for "that table or column is not there". */
export const isMissing = (code: string | undefined, message = "") =>
  code === "42P01" || code === "42703" || code === "PGRST204" || code === "PGRST205" || /does not exist|Could not find/i.test(message);

export function statusRows(files: string[], probe: Record<string, State>, marks: string[]): Row[] {
  return files
    .filter((f) => /^\d{4}_.+\.sql$/.test(f))
    .sort()
    .map((file) => {
      const n = file.slice(0, 4);
      const name = file.replace(/\.sql$/, "");
      if (marks.includes(name)) return { file, state: "applied" as State, how: "schema_marks" };
      const p = probe[n];
      if (p) return { file, state: p, how: PROBES[n] ? `${PROBES[n].table}(${PROBES[n].columns})` : "probe" };
      return { file, state: "unknown" as State, how: "no probe (changes functions, policies or constraints only)" };
    });
}

/** Drift: a later migration is applied while an earlier one is missing, or a migration is missing at all. */
export function drift(rows: Row[]): string[] {
  const out: string[] = [];
  const lastApplied = rows.map((r) => r.state).lastIndexOf("applied");
  rows.forEach((r, i) => {
    if (r.state === "missing") out.push(i < lastApplied ? `${r.file} is missing but later migrations are applied: apply it now (they are written to run in any order).` : `${r.file} is not applied yet.`);
    if (r.state === "error") out.push(`${r.file}: the probe failed; check the database is reachable.`);
  });
  return out;
}
