import type { Metadata } from "next";
import { withPage } from "@/lib/seo";
import Link from "next/link";
import { ModelLimit } from "@/components/marketing/ModelLimit";
import { Nav, Footer } from "@/components/shell/Shell";
import { PageHero, Section } from "@/components/marketing/page-shell";
import { EMAIL_PRIMARY } from "@/lib/brand";
import { PORTFOLIO, REPORT, RUSH, formatPrice, portfolioEnabled, rushEnabled, salesMode } from "@/lib/payments";
import { LOT_BANDS, REPORT, RUSH, formatPrice, lotSizesEnabled, rushEnabled, salesMode } from "@/lib/payments";

export const metadata: Metadata = withPage("/pricing", {
  title: "Pricing",
  description: "The public record for any US address is free with no account. Our models, run for one house, are the paid part.",
});
// The price shows only when checkout is switched on, so the page is rendered per request.
export const dynamic = "force-dynamic";

// History, kept because the rule it produced still stands.
//
// Until 2026-10-29 this page showed four named tiers with placeholder prices,
// two live purchase buttons, a refund line and support windows. None of it was
// confirmed, so it was all withdrawn and the old Lemon Squeezy checkout was
// disabled (and removed on 2026-11-29).
//
// On 2026-11-17 the site changed direction (docs/design/site-redesign-brief.md).
// The rule is unchanged:
//
//   Do not put a price, an entitlement list or a purchase button on this page
//   until every line is something SPARC Labs LLC can be held to in a contract.
//
// 22 November 2026: the house report can be bought, behind CHECKOUT_ENABLED
// (src/lib/payments/catalog.ts). With it off, this page is exactly as before.
// With it on, the report card carries its price and one link to /report/buy,
// and the Terms carry the report's billing and refund terms (/terms#reports),
// both read from the same catalogue entry. docs/payments.md lists what Kyle
// signs off before it is switched on in production.
//
// 29 November 2026 (pricing review): the plan card gets fixed short lines, the
// delivery days, the pay-when-ready and full-refund promise (/terms#reports),
// and the rush add-on (only when rushEnabled()). The "for scale" sentence
// became a small bar chart. The invitation page drops the "run by hand" and
// "before we charge" lists, written before the models were on the site (Kyle,
// 23 Nov: the site is written in its finished state). The price still shows
// only in open sale (ORDERS_OPEN).

// For scale, the costs a buyer already knows. Rocket Mortgage, "How much does a
// home inspection cost in 2026?" (updated 12 November 2026, citing 2026
// HomeAdvisor data), opened 22 November 2026: a standard inspection "typically
// costs about $343, with most inspections falling between $296 – $424"; an
// optional radon test $150–$250 and sewer scope $175–$295. Angi, "How much
// does an elevation certificate cost?", opened 29 November 2026: $400 to $800.
// Add a row only from a page someone has opened, with the date, as above.
const FOR_SCALE: { label: string; low: number; high: number }[] = [
  { label: "An elevation certificate", low: 400, high: 800 },
  { label: "A standard home inspection", low: 296, high: 424 },
  { label: "A sewer scope added to it", low: 175, high: 295 },
  { label: "A radon test added to it", low: 150, high: 250 },
];
const FOR_SCALE_SOURCE = "inspection and add-ons, 2026 HomeAdvisor figures via Rocket Mortgage; elevation certificate, Angi.";

/** The report's price beside the costs a buyer already pays around an inspection, as plain range bars. */
function ForScale({ priceCents }: { priceCents: number }) {
  const price = priceCents / 100;
  const rows = [...FOR_SCALE, { label: "The SPARC Labs Field Kit", low: price, high: price }];
  const max = Math.max(...rows.map((r) => r.high)) * 1.18;
  const pct = (v: number) => `${(v / max) * 100}%`;
  return (
    <figure style={{ margin: "28px 0 0", maxWidth: 760 }}>
      <figcaption style={{ fontSize: 15, fontWeight: 700, color: "var(--ink)", marginBottom: 12 }}>
        For scale: what buyers already pay around an inspection
      </figcaption>
      <table aria-label="Typical cost ranges, in US dollars, beside the price of the SPARC Labs Field Kit" style={{ width: "100%", borderCollapse: "collapse" }}>
        <tbody>
          {rows.map((r) => {
            const ours = r.low === r.high;
            return (
              <tr key={r.label}>
                <th
                  scope="row"
                  style={{ textAlign: "left", fontSize: 14, color: "var(--ink-2)", fontWeight: ours ? 700 : 400, padding: "5px 12px 5px 0", width: "40%" }}
                >
                  {r.label}
                </th>
                <td style={{ padding: "5px 0" }}>
                  <div style={{ position: "relative", height: 20 }}>
                    <div
                      aria-hidden
                      style={{
                        position: "absolute",
                        left: pct(r.low),
                        width: ours ? 10 : pct(r.high - r.low),
                        marginLeft: ours ? -5 : 0,
                        top: 4,
                        height: 12,
                        borderRadius: 4,
                        background: ours ? "var(--ink)" : "var(--ink-2)",
                        opacity: ours ? 1 : 0.35,
                      }}
                    />
                    <span
                      className="mono"
                      style={{ position: "absolute", left: `calc(${pct(r.high)} + ${ours ? 12 : 8}px)`, top: 1, fontSize: 12, color: "var(--ink-2)", whiteSpace: "nowrap" }}
                    >
                      {ours ? formatPrice(priceCents) : `$${r.low} to $${r.high}`}
                    </span>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mono" style={{ fontSize: 11, color: "var(--muted)", margin: "10px 0 0", lineHeight: 1.6 }}>
        Typical ranges: {FOR_SCALE_SOURCE} Ours is before any sales tax.
      </p>
    </figure>
  );
}

// The short lines on the plan card. Each must stay true of every report sold:
// they shorten REPORT.includes in src/lib/payments/catalog.ts, which is the
// full, contract version shown on /report/buy and in the Terms.
const FIELD_KIT_LINES = [
  "Flood, heat, ground movement and wind, modeled for the streets around the house",
  "The house report, with the evidence and range behind every finding",
  "An atlas that opens with no internet, print-ready maps and the data files",
  "Free corrections for good, and 12 months of updates",
  "A year of Storm Ahead, free",
];

// Price by lot size (Kyle, 30 Nov 2026, CHI D85): bigger lots get a model of
// their own and are read by hand as a new place. Bands over 2 acres read
// "opening soon" until their Stripe Prices are set (lotSizesEnabled()).
function LotBands({ open }: { open: boolean }) {
  return (
    <table className="lot-bands" style={{ fontSize: 13, color: "var(--ink-2)", borderCollapse: "collapse", margin: "4px 0 8px" }}>
      <caption style={{ textAlign: "left", fontWeight: 600, color: "var(--ink)", paddingBottom: 4 }}>By lot size</caption>
      <tbody>
        {LOT_BANDS.map((b) => (
          <tr key={b.band}>
            <th scope="row" style={{ textAlign: "left", fontWeight: 400, padding: "2px 16px 2px 0" }}>{b.label}</th>
            <td style={{ padding: "2px 0" }}>
              {b.feeCents === null
                ? "not offered yet"
                : b.feeCents === 0 || open
                  ? formatPrice(REPORT.priceCents + b.feeCents)
                  : `${formatPrice(REPORT.priceCents + b.feeCents)}, opening soon`}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// The four plans (Kyle, 25 Nov 2026): the SPARC Labs Field Kit report;
// Storm Ahead ("first year free with report, and then 79 a year", price shown
// here); and, marked coming soon, Storm Ahead with an Acorn sensor and the
// Field Kit with an Acorn. No sensor price: nothing is built yet.
function Plans({ price, deliveryDays, rush, lotsOpen }: { price?: string; deliveryDays?: number; rush?: { price: string; days: number }; lotsOpen?: boolean }) {
  return (
    <div className="plans">
      <div className="plan plan-main">
        <div className="kicker">bought once · for one house</div>
        <h3>The SPARC Labs Field Kit</h3>
        {price ? (
          <div className="plan-price">
            {price}
            <small>once, plus any sales tax</small>
          </div>
        ) : null}
        {price ? <LotBands open={lotsOpen === true} /> : null}
        <ul>
          {FIELD_KIT_LINES.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
        <ModelLimit />
        {deliveryDays ? (
          <p style={{ fontSize: 13, color: "var(--ink-2)", lineHeight: 1.55, margin: 0 }}>
            Ready within {deliveryDays} working days. You pay when it is ready, and nothing if we cannot model your
            place or you cancel because we are late. If it is materially wrong about what it describes, we refund it in
            full.
          </p>
        ) : null}
        {rush ? (
          <p style={{ fontSize: 13, color: "var(--ink-2)", lineHeight: 1.55, margin: 0 }}>
            <strong>Short inspection window?</strong> Rush it: within {rush.days} working days for {rush.price} more,
            charged only if we make it.
          </p>
        ) : null}
        <div className="plan-go row" style={{ gap: 8, flexWrap: "wrap" }}>
          <Link href={price ? "/report/buy" : "/start"} className="btn btn-accent">Get a report <span className="arrow">→</span></Link>
          <Link href="/report/sample" className="btn">See a sample</Link>
          <Link href="/check" className="btn btn-ghost">Check your address, free</Link>
        </div>
      </div>
      <div className="plan">
        <div className="kicker">yearly · after your free year</div>
        <h3>Storm Ahead</h3>
        <div className="plan-price">
          $79<small>a year</small>
        </div>
        <ul>
          <li>Watches the official forecasts for your house</li>
          <li>Runs your house&apos;s own flood and wind models when a storm is on course</li>
          <li>Free for the first year with every report</li>
          <li>Nothing renews unless you choose to</li>
        </ul>
        <div className="plan-go">
          <Link href="/storm-ahead" className="btn">How Storm Ahead works</Link>
        </div>
      </div>
      <div className="plan plan-soon">
        <div className="kicker">coming soon</div>
        <h3>Storm Ahead with Acorn</h3>
        <ul>
          <li>Storm Ahead, plus an Acorn sensor in your yard</li>
          <li>Rain, wind and heat measured at your own house</li>
        </ul>
        <div className="plan-go">
          <Link href="/acorn" className="btn btn-ghost">Meet Acorn</Link>
        </div>
      </div>
      <div className="plan plan-soon">
        <div className="kicker">coming soon</div>
        <h3>The Field Kit with Acorn</h3>
        <ul>
          <li>The SPARC Labs Field Kit report for your house</li>
          <li>An Acorn sensor that keeps checking it</li>
        </ul>
        <div className="plan-go">
          <Link href="/acorn" className="btn btn-ghost">Meet Acorn</Link>
        </div>
      </div>
    </div>
  );
}

export default function PricingPage() {
  // The price goes on this page only when anyone can order (ORDERS_OPEN).
  // During the invitation-only soft launch it reads as not on sale.
  return salesMode() === "open" ? <OnSale /> : <NotOnSale />;
}

function OnSale() {
  return (
    <>
      <Nav active="pricing" />
      <main id="main">
      <PageHero
        kicker="pricing"
        title="The public record is free. The SPARC Labs Field Kit is paid."
        lead="Looking up what is on record costs nothing and needs no account. When you are deciding on one house, the SPARC Labs Field Kit runs our own models for it: a house report, an atlas, maps to print and a year of updates."
        accent="var(--amber)"
      />
      <Section kicker="plans" title="One report for the house. Storm Ahead to keep watching it.">
        <Plans
          price={formatPrice(REPORT.priceCents)}
          deliveryDays={REPORT.deliveryDays}
          rush={rushEnabled() ? { price: formatPrice(RUSH.priceCents), days: RUSH.workingDays } : undefined}
          lotsOpen={lotSizesEnabled()}
        />
        <p style={{ marginTop: 20, fontSize: 14, lineHeight: 1.7, color: "var(--ink-2)", maxWidth: 760 }}>
          The public record for any US address stays free, with no account: FEMA flood zones, claims nearby, storm
          tracks, sinkholes and more. <Link href="/map">Look up a home</Link>.
        </p>
        {portfolioEnabled() && (
          <p style={{ marginTop: 12, fontSize: 14, lineHeight: 1.7, color: "var(--ink-2)", maxWidth: 760 }}>
            <strong>Three or more homes?</strong> Order {PORTFOLIO.minHomes} or more together and each is{" "}
            {formatPrice(PORTFOLIO.priceCents)}. The same for anyone, with nothing to negotiate.{" "}
            <Link href="/for/landlords">For landlords</Link>.
          </p>
        )}
        <ForScale priceCents={REPORT.priceCents} />
      </Section>

      <Section sunken kicker="what it is not" title="Said before you pay, not after.">
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 15, color: "var(--ink-2)", lineHeight: 1.7, maxWidth: 760 }}>
          {REPORT.isNot.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
        <p style={{ marginTop: 18, fontSize: 14, lineHeight: 1.7, color: "var(--muted)", maxWidth: 760 }}>
          Billing and refund terms are in
          the <Link href="/terms#reports">Terms of Service</Link>. Questions: {EMAIL_PRIMARY}.
        </p>
      </Section>
      </main>
      <Footer />
    </>
  );
}

function NotOnSale() {
  return (
    <>
      <Nav active="pricing" />
      <main id="main">
      <PageHero
        kicker="pricing · by invitation"
        title="The public record is free. The SPARC Labs Field Kit is paid."
        lead="Looking up what is on record costs nothing and needs no account. Our own models, run for one house, are the paid part. Reports are by invitation while we open, and the price is given to you in writing."
        accent="var(--amber)"
      />

      <Section kicker="plans" title="One report for the house. Storm Ahead to keep watching it.">
        <Plans />
      </Section>

      <Section sunken kicker="by invitation" title="Ask for an invitation.">
        <p style={{ fontSize: 15, lineHeight: 1.7, color: "var(--ink-2)", maxWidth: 760, margin: "0 0 20px" }}>
          We are opening to a few buyers a week, so every report gets our full attention. Tell us the address and
          your inspection deadline. We check that our models cover the place before anything is agreed, and the
          price and delivery date are given to you in writing. You pay only when the report is ready.
        </p>
        <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
          <Link href="/start" className="btn btn-accent">
            Ask for a report <span className="arrow">→</span>
          </Link>
          <Link href="/report/sample" className="btn">
            See a sample report
          </Link>
        </div>
        <p className="mono" style={{ marginTop: 18, fontSize: 11, color: "var(--muted)" }}>
          or email {EMAIL_PRIMARY}
        </p>
      </Section>
      </main>

      <Footer />
    </>
  );
}
