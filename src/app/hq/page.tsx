import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { confirmedEmail } from "@/lib/auth/confirmed";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { loadBoard, mayOpenHq, WINDOWS, type Window } from "@/lib/funnel/load";
import { Dashboard } from "@/components/hq/Dashboard";

export const metadata: Metadata = {
  title: "Numbers",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ d?: string }> };

// Kyle's numbers board: visits, address searches, orders, payments, refunds
// and survey answers. Only the emails in HQ_EMAILS may open it; anyone else
// gets the ordinary "not found" page, so the page does not announce itself.
export default async function HqPage({ searchParams }: Props) {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent("/hq")}`);
  if (!mayOpenHq(confirmedEmail(user))) notFound();

  const sp = await searchParams;
  const d = Number(sp.d);
  const windowDays: Window = (WINDOWS as readonly number[]).includes(d) ? (d as Window) : 30;
  const board = await loadBoard(windowDays);
  return <Dashboard board={board} />;
}
