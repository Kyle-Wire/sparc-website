// Server only: reads the funnel and the survey with the service-role client,
// for the /hq dashboard. See summary.ts for what each number means.
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { nyDay } from "./hash";
import { summarise, type DailyRow, type FacetRow, type OrderRow, type Summary, type SurveyRow, type TopRow } from "./summary";

export const WINDOWS = [7, 30, 90] as const;
export type Window = (typeof WINDOWS)[number];

export type Board = { summary: Summary; top: TopRow[]; windowDays: Window; asOf: string };

export async function loadBoard(windowDays: Window, now = new Date()): Promise<Board> {
  const db = createSupabaseAdminClient();
  const untilDay = nyDay(now);
  const sinceDate = new Date(now.getTime() - (windowDays - 1) * 86_400_000);
  const sinceDay = nyDay(sinceDate);
  // Midnight in New York is 04:00 or 05:00 UTC; start at 04:00 UTC and let
  // the SQL group by New York day, so at most an hour leaks in at the edge.
  const since = `${sinceDay}T04:00:00Z`;

  await db.rpc("prune_funnel_events").then(() => {}, () => {});

  const [daily, top, facets, orderPage, orders, surveys, first] = await Promise.all([
    db.rpc("funnel_daily", { p_since: since }),
    db.rpc("funnel_top", { p_since: since, p_limit: 10 }),
    db.rpc("funnel_facets", { p_since: since }),
    db.rpc("funnel_path_visitors", { p_since: since, p_path: "/report/buy" }),
    db.from("report_orders").select("status,created_at,card_saved_at,paid_at,refunded_at,test_mode").gte("created_at", since),
    db
      .from("report_surveys")
      .select("useful,recommend,changed,price_band,unclear,who_else,anything_else,quote_ok,created_at")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(500),
    db.from("funnel_events").select("at").order("at", { ascending: true }).limit(1).maybeSingle<{ at: string }>(),
  ]);
  for (const r of [daily, top, facets, orderPage, orders, surveys]) if (r.error) throw new Error(r.error.message);

  const summary = summarise({
    since: sinceDay,
    until: untilDay,
    daily: (daily.data ?? []) as DailyRow[],
    orderPageVisitors: Number(orderPage.data ?? 0),
    orders: (orders.data ?? []) as OrderRow[],
    surveys: (surveys.data ?? []) as SurveyRow[],
    firstCounted: first.data?.at ? nyDay(new Date(first.data.at)) : null,
    facets: (facets.data ?? []) as FacetRow[],
  });
  return { summary, top: (top.data ?? []) as TopRow[], windowDays, asOf: now.toISOString() };
}

/** Who may open /hq: the emails in HQ_EMAILS (comma-separated, set in Vercel). Nobody when unset. */
export function mayOpenHq(email: string | null | undefined): boolean {
  if (!email) return false;
  const list = (process.env.HQ_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return list.includes(email.toLowerCase());
}
