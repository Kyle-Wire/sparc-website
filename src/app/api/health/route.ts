import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { healthFrom } from "@/lib/ops/health";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/health: 200 when the database answers, 503 when it does not or,
// while checkout is on, when a launch-day switch is not set, with
// what is configured (src/lib/ops/health.ts: booleans and modes, no secrets).
// Point a free uptime checker at it; the runner's morning digest can read it.
export async function GET() {
  let reachable = false;
  let marks: string[] = [];
  try {
    const admin = createSupabaseAdminClient();
    const r = await Promise.race([
      admin.from("order_settings").select("id", { head: true, count: "exact" }),
      new Promise<{ error: Error }>((res) => setTimeout(() => res({ error: new Error("timeout") }), 4000)),
    ]);
    reachable = !r.error;
    if (reachable) {
      const m = await admin.from("schema_marks").select("migration");
      marks = (m.data ?? []).map((x: { migration: string }) => x.migration);
    }
  } catch {
    reachable = false;
  }
  const h = healthFrom(process.env, { reachable, marks });
  return NextResponse.json(h, { status: h.ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
