import { SITE_URL } from "@/lib/brand";
import { KIND_LABELS, PARTNER_NEVER_SEES, type PartnerKind } from "@/lib/partners/rules";

// What a partner sees on /account/partner, apart from the database reads, so
// it can be previewed with made-up rows. Promises on /partners: visits, a
// count of delivered reports, and first names and dates for clients who
// agreed. Nothing else.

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
  visits: series,
  delivered,
  ready,
}: {
  partner: DashboardPartner;
  visits: { day: string; visits: number }[];
  delivered: number;
  ready: { name: string; at: string }[];
}) {
  const link = `${SITE_URL}/r/${partner.code}`;
  const total = series.reduce((a, b) => a + b.visits, 0);
  const peak = Math.max(1, ...series.map((s) => s.visits));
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
            ? "Your link is paused: it still opens the site but does not count visits or remember your code. Write to us to restart it."
            : `Add ?to=/report/sample to land on the sample report. ${partner.show_name ? "Clients see your name on the order page." : "Clients do not see your name; write to us to change that."}`}
        </p>
      </div>

      <div className="pt-stats">
        <div className="card pt-stat"><b>{total}</b><span>link visits, last 30 days</span></div>
        <div className="card pt-stat"><b>{delivered}</b><span>reports delivered through your link, all time</span></div>
        <div className="card pt-stat"><b>$0</b><span>paid to you, as the pledge says</span></div>
      </div>

      <div className="card" style={{ padding: 22 }}>
        <div className="kicker">visits by day · last 30 days</div>
        <div className="pt-bars" role="img" aria-label={`Bar chart of link visits per day over the last 30 days, ${total} in all, at most ${peak === 1 && total === 0 ? 0 : peak} in one day.`}>
          {series.map((s) => (
            <i key={s.day} title={`${s.day}: ${s.visits}`} style={{ height: `${(s.visits / peak) * 100}%` }} />
          ))}
        </div>
        <p className="pt-small" style={{ marginTop: 4 }}>
          {series[0].day} to {series[series.length - 1].day}. A visit is one open of your link; the same person opening it twice counts twice.
        </p>
      </div>

      <div className="card" style={{ padding: 22 }}>
        <div className="kicker">ready reports · clients who said you may know</div>
        {ready.length === 0 ? (
          <p style={{ margin: "8px 0 0" }}>None yet. A client chooses this on the order page; most will not, and that is fine.</p>
        ) : (
          <table className="pt-table" style={{ marginTop: 8 }}>
            <thead><tr><th>Client</th><th>Report ready on</th></tr></thead>
            <tbody>{ready.map((d, i) => <tr key={i}><td>{d.name}</td><td>{fmt(d.at)}</td></tr>)}</tbody>
          </table>
        )}
        <p className="pt-small">You never see {PARTNER_NEVER_SEES.join(", ")}.</p>
      </div>
    </div>
  );
}
