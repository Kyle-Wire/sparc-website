import { createSupabaseServerClient } from "@/lib/supabase/server";
import { EMAIL_PRIMARY } from "@/lib/brand";

export const dynamic = "force-dynamic";

const CLOSE_MESSAGES: Record<string, string> = {
  confirm: "Type the word delete in the box to confirm.",
  "open-orders": "You have a report order under way. Cancel it from Reports, or wait until it is delivered, then delete the account.",
  error: "We could not close the account just now. Nothing was charged; write to us and we will finish it.",
};

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ close?: string }> }) {
  const close = (await searchParams).close;
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <form className="card" style={{ padding: 24 }} action="/api/account/profile" method="post">
        <div className="kicker">profile</div>
        <h2 style={{ fontSize: 22, fontWeight: 700, margin: "8px 0 16px" }}>Display name</h2>
        <div className="grid-2" style={{ gap: 12 }}>
          <div><label className="label" htmlFor="ac-email">Email</label><input id="ac-email" className="input mono" value={user.email ?? ""} readOnly /></div>
          <div><label className="label" htmlFor="ac-full-name">Full name</label><input id="ac-full-name" className="input" name="full_name" defaultValue={user.user_metadata?.full_name ?? ""} placeholder="Naomi Schaal" /></div>
          <div><label className="label" htmlFor="ac-profession">Profession</label>
            <select id="ac-profession" className="input" name="profession" defaultValue={user.user_metadata?.profession ?? ""}>
              <option value="">Select one…</option>
              <option>Researcher / Faculty</option>
              <option>Graduate student</option>
              <option>Undergraduate student</option>
              <option>Industry / Practitioner</option>
              <option>Public sector / Government</option>
              <option>Journalist</option>
              <option>Other</option>
            </select>
          </div>
          <div><label className="label" htmlFor="ac-organization">Organization</label><input id="ac-organization" className="input" name="organization" defaultValue={user.user_metadata?.organization ?? ""} placeholder="UC Berkeley · Geography" /></div>
        </div>
        <div className="row" style={{ marginTop: 16, justifyContent: "flex-end" }}><button type="submit" className="btn btn-primary">Save</button></div>
      </form>

      <form className="card" style={{ padding: 24 }} action="/api/account/delete" method="post">
        <div className="kicker">danger zone</div>
        <h2 style={{ fontSize: 20, fontWeight: 700, margin: "8px 0 6px" }}>Delete account</h2>
        {close ? <p role="alert" style={{ color: "var(--accent)", fontSize: 14, margin: "0 0 10px" }}>{CLOSE_MESSAGES[close] ?? CLOSE_MESSAGES.error}</p> : null}
        <p style={{ color: "var(--ink-2)", fontSize: 14, lineHeight: 1.55, margin: "0 0 10px" }}>
          This deletes your login, your settings and any order that was never paid for. An order still being made has to be cancelled or finished first.
        </p>
        <p style={{ color: "var(--ink-2)", fontSize: 14, lineHeight: 1.55, margin: "0 0 14px" }}>
          A report you paid for stays on our books as a payment record (amount, tax, date), because the law and refunds need it. Its address and report files are erased 120 days after you paid. Questions: <a href={`mailto:${EMAIL_PRIMARY}?subject=Delete%20my%20account`}>{EMAIL_PRIMARY}</a>.
        </p>
        <label className="label" htmlFor="ac-close-confirm">Type &ldquo;delete&rdquo; to confirm</label>
        <div className="row" style={{ gap: 12, flexWrap: "wrap" }}>
          <input id="ac-close-confirm" className="input" name="confirm" autoComplete="off" required style={{ maxWidth: 220 }} />
          <button type="submit" className="btn">Delete my account</button>
        </div>
      </form>
    </div>
  );
}
