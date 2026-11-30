import { SITE_URL } from "@/lib/brand";
import { KIND_LABELS, PARTNER_NEVER_SEES, type PartnerKind } from "@/lib/partners/rules";

// What a partner sees on /account/partner, apart from the database reads, so
// it can be previewed with made-up rows. Status only (legal/research2 C2, P3):
// their link, and first names and ready dates for clients who ticked the box.
// No counts, rankings, charts or exports: those would make the page a business
// tool for the partner, a thing of value under Regulation X.

export interface DashboardPartner {
  code: string | null;
  status: string;
  kind: PartnerKind;
  name: string;
  organization: string | null;
  show_name: boolean;
}

export function PartnerDashboard({
  partner,
  ready,
}: {
  partner: DashboardPartner;
  ready: { name: string; at: string }[];
}) {
  const link = `${SITE_URL}/r/${partner.code}`;
  const fmt = (iso: string) => new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric" }).format(new Date(iso));

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <div className="card" style={{ padding: 24 }}>
        <div className="kicker">
          partner link · {KIND_LABELS[partner.kind].toLowerCase()}
          {partner.status === "paused" ? " · paused" : ""}
        </div>
        <h2 style={{ margin: "8px 0 12px" }}>{partner.organization ? `${partner.name}, ${partner.organization}` : partner.name}</h2>
        <div className="pt-linkbox">
          <code>{link}</code>
          <a className="btn" href={`${link}?to=/report/sample`}>Test it</a>
        </div>
        <p className="pt-small">
          {partner.status === "paused"
            ? "Your link is paused: it still opens the site but does not remember your code. Write to us to restart it."
            : `Add ?to=/report/sample to land on the sample report. ${partner.show_name ? "Clients see your name on the order page." : "Clients do not see your name; write to us to change that."}`}
        </p>
      </div>

      <div className="card" style={{ padding: 22 }}>
        <div className="kicker">ready reports · clients who said you may know</div>
        {ready.length === 0 ? (
          <p style={{ margin: "8px 0 0" }}>
            None yet. A client chooses this on the order page, and can turn it off later. Most will not tick it, and that
            is fine.
          </p>
        ) : (
          <table className="pt-table" style={{ marginTop: 8 }}>
            <thead><tr><th>First name</th><th>Report ready on</th></tr></thead>
            <tbody>{ready.map((d, i) => <tr key={i}><td>{d.name}</td><td>{fmt(d.at)}</td></tr>)}</tbody>
          </table>
        )}
        <p className="pt-small">You never see {PARTNER_NEVER_SEES.join(", ")}.</p>
      </div>
    </div>
  );
}
