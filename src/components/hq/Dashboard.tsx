import * as React from "react";
import Link from "next/link";
import type { Route } from "next";
import type { Board } from "@/lib/funnel/load";
import { PRICE_BANDS, CHANGED } from "@/lib/survey/answers";
import { REPORT } from "@/lib/payments/catalog";
import "./hq.css";

// Kyle's numbers board at /hq: how many people come, how far they get, and
// what buyers say afterwards. Server-rendered; the only interaction is the
// window switch and native hover titles on the daily bars.

const fmt = (n: number) => n.toLocaleString("en-US");
const fmtPct = (p: number | null) => (p === null ? "–" : `${p}%`);
const shortDay = (d: string) =>
  new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="hq-tile">
      <span className="hq-tile-label">{label}</span>
      <span className="hq-tile-value">{value}</span>
      {note && <span className="hq-tile-note">{note}</span>}
    </div>
  );
}

function DailyBars({ title, series, firstCounted }: { title: string; series: { day: string; value: number }[]; firstCounted: string | null }) {
  const W = 640, H = 150, L = 30, B = 22, T = 8;
  const max = Math.max(1, ...series.map((s) => s.value));
  const nice = max <= 4 ? 4 : Math.ceil(max / 10) * 10;
  const bw = (W - L) / series.length;
  const y = (v: number) => T + (H - T - B) * (1 - v / nice);
  const before = (d: string) => !firstCounted || d < firstCounted;
  const labelEvery = Math.ceil(series.length / 6);
  return (
    <div className="hq-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}, one bar per day`}>
        {[0, nice / 2, nice].map((g) => (
          <g key={g}>
            <line className="grid" x1={L} x2={W} y1={y(g)} y2={y(g)} />
            <text className="axis" x={L - 4} y={y(g) + 3} textAnchor="end">{fmt(g)}</text>
          </g>
        ))}
        {series.map((s, i) => {
          const x = L + i * bw + Math.min(2, bw * 0.15);
          const w = Math.max(1, bw - Math.min(4, bw * 0.3));
          const h = Math.max(0, y(0) - y(s.value));
          return before(s.day) ? (
            <rect key={s.day} className="nodata" x={x} y={T} width={w} height={H - T - B}>
              <title>{`${shortDay(s.day)}: not counted yet`}</title>
            </rect>
          ) : (
            <g key={s.day}>
              <rect x={L + i * bw} y={T} width={bw} height={H - T - B} fill="transparent">
                <title>{`${shortDay(s.day)}: ${fmt(s.value)}`}</title>
              </rect>
              <path
                className="bar"
                d={h > 0 ? `M${x},${y(0)} v${-(h - Math.min(4, h))} q0,-${Math.min(4, h)} ${Math.min(4, w / 2)},-${Math.min(4, h)} h${w - 2 * Math.min(4, w / 2)} q${Math.min(4, w / 2)},0 ${Math.min(4, w / 2)},${Math.min(4, h)} v${h - Math.min(4, h)} z` : ""}
                pointerEvents="none"
              />
            </g>
          );
        })}
        {series.map((s, i) =>
          i % labelEvery === 0 ? (
            <text key={s.day} className="axis" x={L + i * bw + bw / 2} y={H - 6} textAnchor="middle">{shortDay(s.day)}</text>
          ) : null,
        )}
      </svg>
    </div>
  );
}

export function Dashboard({ board }: { board: Board }) {
  const { summary: s, top, windowDays } = board;
  const first = s.steps[0].n;
  const paid = s.steps.find((x) => x.key === "paid")!;
  const cards = s.steps.find((x) => x.key === "card_saved")!;
  const gapDays = s.firstCounted ? s.days.filter((d) => d < s.firstCounted!).length : s.days.length;
  const paths = top.filter((t) => t.kind === "path");
  const sources = top.filter((t) => t.kind === "source");
  const rec = s.surveys.promoters + s.surveys.passives + s.surveys.detractors;

  return (
    <main id="main" className="hq">
      <div className="hq-head">
        <div>
          <h1>Numbers</h1>
          <span className="hq-asof">
            Last {windowDays} days, New York time · as of{" "}
            {new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(board.asOf))}
          </span>
        </div>
        <nav className="hq-windows" aria-label="Time window">
          {([7, 30, 90] as const).map((d) => (
            <Link key={d} href={`/hq?d=${d}` as Route} aria-current={d === windowDays ? "page" : undefined}>{d} days</Link>
          ))}
        </nav>
      </div>

      {gapDays > 0 && (
        <p className="hq-gap">
          {s.firstCounted
            ? `Counting started on ${shortDay(s.firstCounted)}, so the first ${gapDays} of these ${s.days.length} days have no visit data (dashed bars). Orders and refunds come from the order records and are complete.`
            : "No visits have been counted yet. Visits appear here after the counting change is live and someone opens the site."}
        </p>
      )}

      <div className="hq-tiles">
        <Tile label="Visitors" value={fmt(first)} note="one person once a day" />
        <Tile label="Address searches" value={fmt(s.steps[1].n)} note={s.side.addressMisses ? `${fmt(s.side.addressMisses)} not found` : undefined} />
        <Tile label="Orders (card saved)" value={fmt(cards.n)} note={s.side.waitlist ? `+ ${fmt(s.side.waitlist)} joined the waitlist` : undefined} />
        <Tile label="Paid reports" value={fmt(paid.n)} note={`${fmt(s.side.refunded)} refunded`} />
      </div>

      <section className="hq-card" aria-labelledby="hq-funnel">
        <h2 id="hq-funnel">From visit to paid report</h2>
        <ol className="hq-funnel">
          {s.steps.map((st, i) => (
            <li key={st.key} className="hq-step" data-src={st.source}>
              <div className="hq-step-top">
                <span>{i + 1}. {st.label}</span>
                <strong>{fmt(st.n)}</strong>
              </div>
              <div className="hq-bar" aria-hidden="true">
                <span style={{ width: `${first > 0 ? Math.min(100, (st.n / first) * 100) : 0}%` }} />
              </div>
              {i > 0 && (
                <span className="hq-step-rate">
                  <b>{fmtPct(st.ofPrev)}</b> of the step before · {fmtPct(st.ofFirst)} of visitors
                </span>
              )}
            </li>
          ))}
        </ol>
        <p>
          Blue steps are counted on the site; black steps come from the order records. Orders placed in this window;
          a report is paid when it is delivered, so the last step lags by up to {REPORT.deliveryDays} working days.
          {s.side.cancelled || s.side.cannotModel ? ` Also: ${s.side.cancelled} canceled, ${s.side.cannotModel} we could not model.` : ""}
          {s.side.testOrders ? ` ${s.side.testOrders} test-mode order${s.side.testOrders === 1 ? "" : "s"} left out.` : ""}
        </p>
      </section>

      <div className="hq-split">
        <section className="hq-card" aria-labelledby="hq-visitors">
          <h2 id="hq-visitors">Visitors a day</h2>
          <DailyBars title="Visitors a day" series={s.series.map((d) => ({ day: d.day, value: d.visitors }))} firstCounted={s.firstCounted} />
        </section>
        <section className="hq-card" aria-labelledby="hq-searches">
          <h2 id="hq-searches">Address searches a day</h2>
          <DailyBars title="Address searches a day" series={s.series.map((d) => ({ day: d.day, value: d.searches }))} firstCounted={s.firstCounted} />
        </section>
      </div>

      <div className="hq-split">
        <section className="hq-card" aria-labelledby="hq-sources">
          <h2 id="hq-sources">Where visitors came from</h2>
          <table className="hq-table">
            <thead><tr><th>Source</th><th className="num">Visitors</th></tr></thead>
            <tbody>
              {sources.length ? sources.map((r) => (
                <tr key={r.label}><td>{r.label}</td><td className="num">{fmt(r.visitors)}</td></tr>
              )) : <tr><td colSpan={2}>Nothing counted yet.</td></tr>}
            </tbody>
          </table>
          <p>&ldquo;search&rdquo; is Google, Bing and the like. &ldquo;partner&rdquo; is a referral link.</p>
        </section>
        <section className="hq-card" aria-labelledby="hq-pages">
          <h2 id="hq-pages">Most-seen pages</h2>
          <table className="hq-table">
            <thead><tr><th>Page</th><th className="num">Visitors</th></tr></thead>
            <tbody>
              {paths.length ? paths.map((r) => (
                <tr key={r.label}><td>{r.label}</td><td className="num">{fmt(r.visitors)}</td></tr>
              )) : <tr><td colSpan={2}>Nothing counted yet.</td></tr>}
            </tbody>
          </table>
        </section>
      </div>

      <section className="hq-card" aria-labelledby="hq-survey">
        <h2 id="hq-survey">What buyers said</h2>
        {s.surveys.n === 0 ? (
          <p>No survey answers in this window. The link goes out with the feedback email 7 days after delivery, and sits on each delivered order in the buyer&apos;s account.</p>
        ) : (
          <>
            <div className="hq-tiles">
              <Tile label="Answers" value={fmt(s.surveys.n)} />
              <Tile label="Useful (1 to 5)" value={s.surveys.usefulAvg?.toFixed(1) ?? "–"} note="average" />
              <Tile label="Would suggest us" value={s.surveys.nps === null ? "–" : String(s.surveys.nps)} note="promoters minus detractors, −100 to 100" />
              <Tile label="Changed a question or decision" value={fmt((s.surveys.changed.asked ?? 0) + (s.surveys.changed.decided ?? 0) + (s.surveys.changed.both ?? 0))} note={`of ${fmt(Object.values(s.surveys.changed).reduce((a, b) => a + b, 0))} who answered`} />
            </div>
            {rec > 0 && (
              <>
                <div className="hq-nps" role="img" aria-label={`${s.surveys.promoters} would suggest us, ${s.surveys.passives} maybe, ${s.surveys.detractors} would not`}>
                  {s.surveys.promoters > 0 && <span className="pro" style={{ flex: s.surveys.promoters }} />}
                  {s.surveys.passives > 0 && <span className="pas" style={{ flex: s.surveys.passives }} />}
                  {s.surveys.detractors > 0 && <span className="det" style={{ flex: s.surveys.detractors }} />}
                </div>
                <div className="hq-legend">
                  <span><i className="pro" style={{ background: "var(--status-ok, #2f6b3f)" }} />Would (9 to 10): {s.surveys.promoters}</span>
                  <span><i style={{ background: "var(--paper-2)", outline: "1px solid var(--rule)" }} />Maybe (7 to 8): {s.surveys.passives}</span>
                  <span><i style={{ background: "var(--crimson, #b3261e)" }} />Would not (0 to 6): {s.surveys.detractors}</span>
                </div>
              </>
            )}
            <table className="hq-table">
              <thead><tr><th>What they would have paid</th><th className="num">Answers</th></tr></thead>
              <tbody>
                {PRICE_BANDS.map((b) => (
                  <tr key={b.value}><td>{b.label}</td><td className="num">{fmt(s.surveys.priceBands[b.value] ?? 0)}</td></tr>
                ))}
              </tbody>
            </table>
            <table className="hq-table">
              <thead><tr><th>Did it change anything?</th><th className="num">Answers</th></tr></thead>
              <tbody>
                {CHANGED.map((c) => (
                  <tr key={c.value}><td>{c.label}</td><td className="num">{fmt(s.surveys.changed[c.value] ?? 0)}</td></tr>
                ))}
              </tbody>
            </table>
            {s.surveys.comments.length > 0 && (
              <>
                <h2>Newest comments</h2>
                <ul className="hq-comments">
                  {s.surveys.comments.map((c, i) => (
                    <li key={i}>
                      {c.text}{" "}
                      <small>· {shortDay(c.at.slice(0, 10))}{c.quoteOk ? " · may be quoted (check wording first)" : " · not for quoting"}</small>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </section>

      <p className="hq-asof">
        Counted without cookies: one person a day is a hash that changes daily. Bots and browsers that ask not to be
        tracked are not counted, so real traffic is a little higher. Rows older than 400 days are deleted.
      </p>
    </main>
  );
}
