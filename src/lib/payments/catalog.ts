/**
 * What is for sale, in one place. /pricing, /report/buy, the order route, the
 * account pages and the Terms all read this file, so a price or a promise is
 * written once.
 *
 * PRICE: $149, Kyle's decision (thread "Rethink pricing so buyers say yes",
 * 3 December 2026: "I'll shift the pricing back to $149 for a report"). It
 * was $149 from 22 November and $199 from 29 November to 3 December. The
 * report is digital: the PDF, the offline atlas, print-ready maps and the
 * data files. The first 12 months of the home record are included. The figure
 * here must equal the report's Price in Stripe (STRIPE_PRICE_REPORT): the
 * deliver step refuses to charge if they differ. The buyer is charged when the
 * report is ready, plus sales tax (Kyle, 22 November 2026; migration 0008).
 *
 * Nothing in this file is shown to a visitor unless checkout is switched on
 * (checkoutEnabled() below), and checkout is switched on only where Kyle sets
 * CHECKOUT_ENABLED=true. The rule from 29 October 2026 still holds: no price,
 * entitlement or buy button goes on a public page until every line can be
 * held to in a contract and the Terms publish the billing and refund terms.
 * The Terms' report section reads REPORT below, so the two cannot drift.
 *
 * 23 November 2026, morning: ground movement came out of `includes` while
 * its readings were held.
 * 23 November 2026, afternoon: Kyle decided ground movement and wind are in
 * every report, and that the site is written in its finished state, since
 * sales are not pushed until every model passes its tests ("we can get the
 * site to a place where we assume everything is good to go"). The lines
 * describe what each section gives; none claims a validation. Where each
 * model stands against its benchmarks lives on /how-we-test (test-runs.ts,
 * receipts.ts), which is the one place that changes as checks finish.
 */

export type ProductId = "home-report";

export interface Product {
  id: ProductId;
  name: string;
  /** In US cents. */
  priceCents: number;
  currency: "USD";
  /** One line under the name. */
  tagline: string;
  /** What the buyer gets. Each line must be true of every report sold. */
  includes: string[];
  /** What it is not. Shown beside the price, not in small print. */
  isNot: string[];
  /** Working days from order to the finished report; later, the buyer may cancel and pays nothing. */
  deliveryDays: number;
}

export const REPORT: Product = {
  id: "home-report",
  // Kyle, 24 Nov 2026 (CHI D65): the whole buyer program is the SPARC Labs
  // Field Kit. Always with the house name in front, never bare "FieldKit"
  // (FieldKit.org exists), and never for the home sensor.
  name: "The SPARC Labs Field Kit",
  priceCents: 14900,
  currency: "USD",
  tagline: "Your house report, an atlas that opens with no internet, print-ready maps and a year of updates. Flood, heat, ground movement and wind around one house and its streets, in our models, with the receipts. Bought once.",
  includes: [
    "Flood: our 3 ft (1 m) flood model run for the streets around the house in design storms and a past storm, showing where water reaches and how deep it stands beside the house in each storm modeled",
    "Heat: modeled street air temperature around the house in a hot spell, afternoon and night, and modeled outdoor comfort (PET) in sun and in shade, with the satellite surface temperature of the block beside them",
    "Ground movement: whether the ground under the block moves differently from the ground around it, from NASA's satellite radar product where it covers the place, as a rate with its range",
    "Wind: storm gusts for the area from long weather-station records, and how wind moves between the buildings around the house, each with its range",
    "How much evidence stands behind every finding, the model's own error and where that was measured, and what to check at the house, set out once at the back",
    "A PDF in your account, yours to keep and share, with an atlas that opens with no internet, print-ready maps and the data files",
    "Corrections free for as long as SPARC Labs exists, and 12 months of updates when a finding changes or a hazard is added for your place",
  ],
  isNot: [
    "Not an engineering survey, a home inspection, an elevation certificate or a flood determination",
    "Not a forecast: it shows what the models show in the storms and hot spells run, not what will happen",
    "No yearly expected loss, payback or insurance quote: the only dollar figures are repair-cost ranges for each storm modeled and what similar homes pay for flood insurance, from FEMA's records, never a quote for this house",
    "Not checked at your house: no model result is compared with a measurement there, and the report says so once, at the back",
    "Nothing about indoor temperature, and the basement and first floor only as you describe them to us",
    "No figure without its range; a check that failed at your place, or another open problem with a figure, is noted beside it",
  ],
  // Kyle, 29 November 2026 (decision card, thread "Set turnaround promise and
  // buyer emails"): 5 working days, down from 10. Buyers usually have 7 to 10
  // calendar days to inspect (Pennsylvania's standard form: 10 when left
  // blank), and 10 working days is two calendar weeks.
  deliveryDays: 5,
};

/**
 * Rush: the report within 2 working days for $99 more (Kyle, 29 November
 * 2026). At most RUSH.weeklyCap rush orders in any seven days, because a rush
 * jumps the queue for the GPU and for the person who reads every report. The
 * fee is charged only if the report is delivered on or before the rush date;
 * if we are late, it is dropped without the buyer asking (rushFeeCents below).
 *
 * Off unless RUSH_ENABLED is "true" and STRIPE_PRICE_RUSH names a Stripe
 * Price of exactly RUSH.priceCents: the deliver step refuses to charge a rush
 * fee the catalogue and Stripe disagree on.
 */
export const RUSH = {
  priceCents: 9900,
  workingDays: 2,
  weeklyCap: 2,
  reference: "home-report-rush",
} as const;

export function rushEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.RUSH_ENABLED === "true" && Boolean(env.STRIPE_PRICE_RUSH);
}

/** Working days promised for an order. */
export function promiseDays(rush: boolean | null | undefined): number {
  return rush ? RUSH.workingDays : REPORT.deliveryDays;
}

/**
 * The rush fee to charge at delivery: the full fee when the report is ready
 * on or before the rush date (both "YYYY-MM-DD" in US Eastern), else nothing.
 */
export function rushFeeCents(rush: boolean | null | undefined, promisedBy: string, deliveredOn: string): number {
  if (!rush) return 0;
  return deliveredOn <= promisedBy ? RUSH.priceCents : 0;
}

/**
 * Several homes at once: one public table, the same for anyone (Kyle, 30
 * November 2026, go-to-market thread: "maybe $179 for the landlords?", when
 * the report was $199). With the report at $149 since 3 December 2026 the
 * several-homes price is $129, the same kind of step down (a proposal in the
 * pricing thread; Kyle can change it before PORTFOLIO_ENABLED is set).
 * Anyone who orders `minHomes` or more homes together pays `priceCents` for
 * each, the first included. It is never offered privately, never tied to a
 * referral, and never paid to an agent, inspector or lender (RESPA; legal
 * research2 C2: any volume price must be one public table open to anyone).
 *
 * Off unless PORTFOLIO_ENABLED is "true" and STRIPE_PRICE_PORTFOLIO names a
 * Stripe Price of exactly PORTFOLIO.priceCents. Until the order form groups
 * homes into one order, the pages say to write to us, and the deliver step
 * charges the report Price as usual.
 */
export const PORTFOLIO = {
  minHomes: 3,
  priceCents: 12900,
  reference: "home-report-portfolio",
} as const;

export function portfolioEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.PORTFOLIO_ENABLED === "true" && Boolean(env.STRIPE_PRICE_PORTFOLIO) && salesMode(env) === "open";
}

/**
 * Lot size: big lots pay more (Kyle, 30 November 2026, decision card in the
 * thread "Crop reports to the buyer's house"; CHI decision D85). Up to 2 acres
 * is the normal report. A lot of 2 to 20 acres needs a flood and wind model of
 * its own and is always read by hand as a new place, so it is the report plus
 * $100 ($249 with the report at $149). 20 to 100 acres also takes in the land that drains onto it:
 * plus $300 ($449). Over 100 acres is not offered yet, because one 1 m flood
 * model cannot cover the land draining onto a lot that size.
 *
 * The bands must match CHI's tools/report/view.py SIZE_BANDS (2, 20 and 100
 * acres). Larger lots are off unless STRIPE_PRICE_LOT_LARGE and
 * STRIPE_PRICE_LOT_ESTATE name Stripe Prices of exactly the fees below: the
 * deliver step refuses a fee the catalogue and Stripe disagree on.
 */
export type LotBand = "standard" | "large" | "estate" | "too_large";

export interface LotBandInfo {
  band: LotBand;
  /** What the buyer reads on the form and the pricing page. */
  label: string;
  /** Largest lot in the band, in acres; null for none. */
  maxAcres: number | null;
  /** The fee on top of the report, in cents; null when the band is not sold. */
  feeCents: number | null;
  /** The Stripe tax line's reference for the fee. */
  reference: string;
}

export const LOT_BANDS: readonly LotBandInfo[] = [
  { band: "standard", label: "Up to 2 acres", maxAcres: 2, feeCents: 0, reference: "home-report" },
  { band: "large", label: "2 to 20 acres", maxAcres: 20, feeCents: 10000, reference: "home-report-lot-large" },
  { band: "estate", label: "20 to 100 acres", maxAcres: 100, feeCents: 30000, reference: "home-report-lot-estate" },
  { band: "too_large", label: "Over 100 acres", maxAcres: null, feeCents: null, reference: "home-report-lot-too-large" },
] as const;

export function lotBand(band: string | null | undefined): LotBandInfo | null {
  return LOT_BANDS.find((b) => b.band === band) ?? null;
}

/** The band a lot of this many acres falls in (each band includes its upper edge). */
export function lotBandFor(acres: number): LotBand {
  for (const b of LOT_BANDS) if (b.maxAcres === null || acres <= b.maxAcres) return b.band;
  return "too_large";
}

/** The fee for a band, in cents: 0 for a normal lot or an unknown band. Never called for too_large (refused at order). */
export function lotFeeCents(band: string | null | undefined): number {
  return lotBand(band)?.feeCents ?? 0;
}

/** Whether lots over 2 acres can be ordered: both Stripe Prices are set. */
export function lotSizesEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.STRIPE_PRICE_LOT_LARGE) && Boolean(env.STRIPE_PRICE_LOT_ESTATE);
}

/** The env var holding a band's Stripe Price id, or null for a band with no fee. */
export function lotPriceVar(band: string | null | undefined): "STRIPE_PRICE_LOT_LARGE" | "STRIPE_PRICE_LOT_ESTATE" | null {
  return band === "large" ? "STRIPE_PRICE_LOT_LARGE" : band === "estate" ? "STRIPE_PRICE_LOT_ESTATE" : null;
}

export const PRODUCTS: Record<ProductId, Product> = { "home-report": REPORT };

/** "$149" for whole dollars, "$149.50" otherwise. */
export function formatPrice(cents: number, currency = "USD"): string {
  const whole = cents % 100 === 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(cents / 100);
}

/**
 * Self-serve checkout is off unless CHECKOUT_ENABLED is exactly "true".
 * Set it in Vercel's Preview environment with the provider in test mode to try
 * the flow; set it in Production only once Kyle has signed off the price,
 * the Terms and a live store.
 */
export function checkoutEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.CHECKOUT_ENABLED === "true";
}

/**
 * How the report is sold. Kyle, 22 November 2026: open by invitation first
 * (a soft launch of 5 to 10 buyers, every report run by hand), then to anyone.
 *
 *   off     checkout is off (CHECKOUT_ENABLED is not "true"): nothing is sold.
 *   invite  checkout is on, and only emails in ORDER_INVITE_EMAILS can order.
 *           /pricing shows no price; /report/buy tells anyone else it is by
 *           invitation. This is the default once checkout is on.
 *   open    checkout is on and ORDERS_OPEN is "true": anyone signed in can order.
 */
export type SalesMode = "off" | "invite" | "open";

/** Test keys start sk_test_ or rk_test_. */
export const isTestKey = (key: string | undefined) => Boolean(key && /^(sk|rk)_test_/.test(key));

/**
 * Production (VERCEL_ENV, as health.ts and alert.ts read it) holding a Stripe
 * test key: a card "saved" there is never charged, so the public must not be
 * able to order (Kyle, 8 December 2026). Previews and local copies are never
 * production, so test keys there work as before. /api/health shows it.
 */
export function testKeyInProduction(env: Record<string, string | undefined> = process.env): boolean {
  return env.VERCEL_ENV === "production" && isTestKey(env.STRIPE_SECRET_KEY);
}

export function salesMode(env: Record<string, string | undefined> = process.env): SalesMode {
  if (!checkoutEnabled(env)) return "off";
  // With a test key in production ORDERS_OPEN is ignored: invited testers only.
  return env.ORDERS_OPEN === "true" && !testKeyInProduction(env) ? "open" : "invite";
}

/**
 * Whether the Field Kit's price is printed on public pages. Always in open
 * sale. While orders are by invitation it stays off unless SHOW_PRICE is
 * "true" (outside-review mockup, 10 December 2026: the reviewer found the
 * Field Station price public but the Field Kit's "given in writing", and
 * asked for $149 to show plainly). Off is the site as it was.
 */
export function priceShown(env: Record<string, string | undefined> = process.env): boolean {
  return salesMode(env) === "open" || env.SHOW_PRICE === "true";
}

/** The invited emails, lower-cased, from a comma- or whitespace-separated list. */
export function invitedEmails(env: Record<string, string | undefined> = process.env): Set<string> {
  return new Set(
    (env.ORDER_INVITE_EMAILS ?? "")
      .split(/[\s,;]+/)
      .map((e) => e.trim().toLowerCase())
      .filter((e) => e.includes("@")),
  );
}

/** Whether this signed-in email may place an order now. */
export function mayOrder(email: string | null | undefined, env: Record<string, string | undefined> = process.env): boolean {
  const mode = salesMode(env);
  if (mode === "off" || !email) return false;
  if (mode === "open") return true;
  return invitedEmails(env).has(email.trim().toLowerCase());
}

/**
 * The sentence the buyer ticks on /report/buy, and the version of the terms
 * they ticked it under. Both are saved with the order (migration 0009), so if
 * a charge is ever disputed we can show what the buyer agreed to and when.
 * Bump the version whenever this sentence, REPORT above or the Terms' report
 * section changes. Form: the date of the change, plus "-draft" until a lawyer
 * has read the Terms.
 */
export const AGREE_STATEMENT =
  "I have read the Report Purchase Agreement and the Terms of Service and agree to them. I understand this is an environmental screening report from models and public data: nobody visits the house, and it is not a home inspection, engineering, geology, surveying or a design.";
// 3 December 2026: the full Terms, Report Purchase Agreement and refund policy
// went up (/terms/full, /terms/report, /refunds, each also a PDF); /terms
// shows their key points. The buyer ticks that they have read the full text. "-draft" stays until a
// Pennsylvania attorney has read them.
// 8 December 2026: late orders (cancel and pay nothing; the late email goes
// by the next working day) reworded in the agreement and the refund policy.
// 9 December 2026: Storm Ahead renamed Field Station (Kyle); name only, scope words unchanged.
export const REPORT_TERMS_VERSION = "2026-12-09-draft";

/** The cap when nothing is set: Kyle, 24 November 2026, "we cap it at 10". */
export const DEFAULT_WEEKLY_CAP = 10;

/**
 * How many orders we take in any seven days, from the environment. The cap in
 * force is order_settings.weekly_cap in the database (migration 0012, changed
 * with `npx tsx scripts/waitlist.ts cap <n|none>`, no deploy needed); this is
 * the fallback when that row cannot be read. ORDERS_WEEKLY_CAP takes a whole
 * number, or "none" / "off" for no cap; unset or unreadable means
 * DEFAULT_WEEKLY_CAP. One person reads every report before it leaves, so past
 * the cap a buyer joins the waitlist (src/lib/payments/waitlist.ts) before a
 * card is saved, rather than us missing the promise after.
 */
export function weeklyCap(env: Record<string, string | undefined> = process.env): number | null {
  const raw = (env.ORDERS_WEEKLY_CAP ?? "").trim().toLowerCase();
  if (raw === "none" || raw === "off") return null;
  const n = Number(raw);
  return raw !== "" && Number.isInteger(n) && n > 0 ? n : DEFAULT_WEEKLY_CAP;
}

/** The order states that count against the weekly cap: the ones we owe work on or have done. */
export const CAP_STATUSES = ["card_saved", "in_progress", "charging", "payment_failed", "delivered", "refunded"] as const;
