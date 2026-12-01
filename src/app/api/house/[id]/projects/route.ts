import { NextRequest, NextResponse } from "next/server";
import { isSameOrigin } from "@/lib/require-same-origin";
import { catalogFile, currentUser, ownOrder } from "@/lib/house/server";
import { catalogNames } from "@/lib/live/record";
import { checkProject, NOTES_PER_DAY } from "@/lib/live/notes";
import { trackServerEvent } from "@/lib/funnel/track";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// "I built something": the household records a project on their own delivered
// house. The runner writes it into the home record with the next update
// (project_built, CHI tools/home/record.py). Row level security on
// public.house_projects enforces the same ownership.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "cross-origin" }, { status: 403 });
  const { id } = await params;
  const own = await ownOrder(id);
  if (!own || own.order.status !== "delivered") return NextResponse.json({ error: "not found" }, { status: 404 });
  const checked = checkProject(await req.json().catch(() => null), catalogNames(await catalogFile()));
  if (!checked.ok) return NextResponse.json({ error: checked.error }, { status: 400 });
  const { supabase } = await currentUser();
  const since = new Date(Date.now() - 86_400_000).toISOString();
  const { count, error: ce } = await supabase.from("house_projects").select("id", { count: "exact", head: true }).eq("order_id", id).gte("created_at", since);
  if (ce) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  if ((count ?? 0) >= NOTES_PER_DAY) return NextResponse.json({ error: "That's a lot for one day. Try again tomorrow." }, { status: 429 });
  const { error } = await supabase.from("house_projects").insert({ user_id: own.userId, order_id: id, ...checked.row });
  if (error) return NextResponse.json({ error: "That didn't save. Please try again in a minute." }, { status: 503 });
  trackServerEvent("home_note", { kind: "project" }, req);
  return NextResponse.json({ ok: true });
}
