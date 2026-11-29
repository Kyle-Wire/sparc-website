import { NextRequest, NextResponse } from "next/server";
import { currentUser, ownOrder, playgroundFile, REQUESTS_PER_MONTH } from "@/lib/house/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// A buyer asks for runs of projects the models can test but haven't run for
// their house yet. GET lists their requests; POST adds one (own delivered
// house only, known projects only, five a calendar month). Row level security
// on public.playground_requests enforces the same ownership.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const own = await ownOrder(id);
  if (!own) return NextResponse.json({ error: "not found" }, { status: 404 });
  const { supabase } = await currentUser();
  const { data, error } = await supabase
    .from("playground_requests")
    .select("id,projects,status,status_note,created_at,done_at")
    .eq("order_id", id)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  return NextResponse.json({ requests: data ?? [], perMonth: REQUESTS_PER_MONTH }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const own = await ownOrder(id);
  if (!own || own.order.status !== "delivered") return NextResponse.json({ error: "not found" }, { status: 404 });
  const body = (await req.json().catch(() => null)) as { projects?: unknown } | null;
  const asked = Array.isArray(body?.projects) ? [...new Set(body.projects.filter((p): p is string => typeof p === "string"))] : [];
  const pg = await playgroundFile(own.userId, id);
  const runnable = new Set((pg?.projects ?? []).filter((p) => Object.values(p.reach).some((r) => r === "next")).map((p) => p.id));
  const projects = asked.filter((p) => runnable.has(p)).sort();
  if (!projects.length || projects.length !== asked.length || projects.length > 12) {
    return NextResponse.json({ error: "Pick projects the models can run for this house." }, { status: 400 });
  }
  const { supabase } = await currentUser();
  const start = new Date();
  start.setUTCDate(1);
  start.setUTCHours(0, 0, 0, 0);
  const { count, error: ce } = await supabase
    .from("playground_requests")
    .select("id", { count: "exact", head: true })
    .eq("order_id", id)
    .gte("created_at", start.toISOString());
  if (ce) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  if ((count ?? 0) >= REQUESTS_PER_MONTH) {
    return NextResponse.json({ error: `That's ${REQUESTS_PER_MONTH} this month already. More open on the 1st.` }, { status: 429 });
  }
  const { error } = await supabase.from("playground_requests").insert({ user_id: own.userId, order_id: id, projects });
  if (error) return NextResponse.json({ error: "That didn't save. Please try again in a minute." }, { status: 503 });
  return NextResponse.json({ ok: true, projects });
}
