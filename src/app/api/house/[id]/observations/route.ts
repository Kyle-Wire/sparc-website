import { NextRequest, NextResponse } from "next/server";
import { isSameOrigin } from "@/lib/require-same-origin";
import { currentUser, ownOrder } from "@/lib/house/server";
import { checkObservation, NOTES_PER_DAY } from "@/lib/live/notes";
import { trackServerEvent } from "@/lib/funnel/track";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// "Tell us what you saw": an observation at the household's own delivered
// house. It never changes a reading; the runner adds it to the home record as
// an observation, an independent check of the models at this house.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "cross-origin" }, { status: 403 });
  const { id } = await params;
  const own = await ownOrder(id);
  if (!own || own.order.status !== "delivered") return NextResponse.json({ error: "not found" }, { status: 404 });
  const checked = checkObservation(await req.json().catch(() => null));
  if (!checked.ok) return NextResponse.json({ error: checked.error }, { status: 400 });
  const { supabase } = await currentUser();
  const since = new Date(Date.now() - 86_400_000).toISOString();
  const { count, error: ce } = await supabase.from("house_observations").select("id", { count: "exact", head: true }).eq("order_id", id).gte("created_at", since);
  if (ce) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  if ((count ?? 0) >= NOTES_PER_DAY) return NextResponse.json({ error: "That's a lot for one day. Try again tomorrow." }, { status: 429 });
  const { error } = await supabase.from("house_observations").insert({ user_id: own.userId, order_id: id, ...checked.row });
  if (error) return NextResponse.json({ error: "That didn't save. Please try again in a minute." }, { status: 503 });
  trackServerEvent("home_note", { kind: "observation" }, req);
  return NextResponse.json({ ok: true });
}
