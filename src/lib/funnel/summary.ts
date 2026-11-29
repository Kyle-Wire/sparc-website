/**
 * Turns what the database holds into what /hq shows: the funnel from a visit
 * to a paid report, a daily series, and the survey's answers. Pure, so it is
 * tested with made-up rows (summary.test.ts).
 *
 * Page views and searches come from funnel_events (daily visitor counts).
 * Orders, cards saved, payments and refunds come from report_orders, the
 * record of truth; test-mode orders are left out and counted on their own.
 */

export type DailyRow = { day: string; event: string; n: number; visitors: number };
export type FacetRow = { event: string; key: string; value: string; n: number };
export type TopRow = { kind: "path" | "source"; label: string; n: number; visitors: number };
export type OrderRow = {
  status: string;
  created_at: string;
  card_saved_at: string | null;
  paid_at: string | null;
  refunded_at: string | null;
  test_mode: boolean | null;
};
export type SurveyRow = {
  useful: number;
  recommend: number | null;
  changed: string | null;
  price_band: string | null;
  unclear: string | null;
  who_else: string | null;
  anything_else: string | null;
  quote_ok: boolean;
  created_at: string;
};

export type Step = { key: string; label: string; n: number; ofPrev: number | null; ofFirst: number | null; source: "events" | "orders" };

export type Summary = {
  days: string[];
  firstCounted: string | null;
  steps: Step[];
  side: { waitlist: number; refunded: number; cancelled: number; cannotModel: number; testOrders: number; addressMisses: number; notCovered: number };
  series: { day: string; visitors: number; searches: number; checkouts: number }[];
  surveys: {
    n: number;
    usefulAvg: number | null;
    nps: number | null;
    promoters: number;
    passives: number;
    detractors: number;
    priceBands: Record<string, number>;
    changed: Record<string, number>;
    comments: { at: string; text: string; quoteOk: boolean }[];
  };
};

const facet = (rows: FacetRow[] | undefined, event: string, key: string, value: string) =>
  (rows ?? []).filter((r) => r.event === event && r.key === key && r.value === value).reduce((a, r) => a + r.n, 0);

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);

/** Every New York day from `since` to `until` inclusive, as YYYY-MM-DD. */
export function dayRange(since: string, until: string): string[] {
  const out: string[] = [];
  const d = new Date(`${since}T12:00:00Z`);
  const end = new Date(`${until}T12:00:00Z`);
  while (d <= end && out.length < 400) {
    out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

export function summarise(args: {
  since: string;
  until: string;
  daily: DailyRow[];
  orderPageVisitors: number;
  orders: OrderRow[];
  surveys: SurveyRow[];
  firstCounted: string | null;
  facets?: FacetRow[];
}): Summary {
  const days = dayRange(args.since, args.until);
  const by = (event: string, field: "n" | "visitors") =>
    args.daily.filter((r) => r.event === event).reduce((s, r) => s + r[field], 0);

  // Visitors summed over days: one person on three days counts three times,
  // the same way most analytics count "visits".
  const visitors = by("visit", "visitors");
  const searches = by("address_check", "n");
  const live = args.orders.filter((o) => !o.test_mode);
  const checkouts = by("checkout_start", "n");
  const cards = live.filter((o) => o.card_saved_at).length;
  const paid = live.filter((o) => o.paid_at).length;

  const raw: Omit<Step, "ofPrev" | "ofFirst">[] = [
    { key: "visit", label: "Visited the site", n: visitors, source: "events" },
    { key: "address_check", label: "Searched an address", n: searches, source: "events" },
    { key: "order_page", label: "Opened the order page", n: args.orderPageVisitors, source: "events" },
    { key: "checkout_start", label: "Started checkout", n: checkouts, source: "events" },
    { key: "card_saved", label: "Saved a card (ordered)", n: cards, source: "orders" },
    { key: "paid", label: "Paid for a delivered report", n: paid, source: "orders" },
  ];
  const steps: Step[] = raw.map((s, i) => ({
    ...s,
    ofPrev: i === 0 ? null : pct(s.n, raw[i - 1].n),
    ofFirst: i === 0 ? null : pct(s.n, raw[0].n),
  }));

  const series = days.map((day) => {
    const get = (e: string, f: "n" | "visitors") => args.daily.find((r) => r.day === day && r.event === e)?.[f] ?? 0;
    return { day, visitors: get("visit", "visitors"), searches: get("address_check", "n"), checkouts: get("checkout_start", "n") };
  });

  const s = args.surveys;
  const rec = s.map((r) => r.recommend).filter((x): x is number => x !== null);
  const promoters = rec.filter((x) => x >= 9).length;
  const detractors = rec.filter((x) => x <= 6).length;
  const count = (key: "price_band" | "changed") =>
    s.reduce<Record<string, number>>((m, r) => {
      const v = r[key];
      if (v) m[v] = (m[v] ?? 0) + 1;
      return m;
    }, {});
  const comments = s
    .flatMap((r) =>
      [r.unclear && `Unclear: ${r.unclear}`, r.anything_else, r.who_else && `Who else: ${r.who_else}`]
        .filter((t): t is string => Boolean(t))
        .map((text) => ({ at: r.created_at, text, quoteOk: r.quote_ok })),
    )
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 8);

  return {
    days,
    firstCounted: args.firstCounted,
    steps,
    side: {
      waitlist: by("waitlist_join", "n"),
      refunded: live.filter((o) => o.refunded_at).length,
      cancelled: live.filter((o) => o.status === "cancelled").length,
      cannotModel: live.filter((o) => o.status === "cannot_model").length,
      testOrders: args.orders.length - live.length,
      addressMisses: facet(args.facets, "address_check", "found", "false"),
      notCovered: facet(args.facets, "coverage_check", "covered", "false"),
    },
    series,
    surveys: {
      n: s.length,
      usefulAvg: s.length ? Math.round((s.reduce((a, r) => a + r.useful, 0) / s.length) * 10) / 10 : null,
      nps: rec.length ? Math.round(((promoters - detractors) / rec.length) * 100) : null,
      promoters,
      passives: rec.length - promoters - detractors,
      detractors,
      priceBands: count("price_band"),
      changed: count("changed"),
      comments,
    },
  };
}
