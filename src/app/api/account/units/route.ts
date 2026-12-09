import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSameOrigin } from "@/lib/require-same-origin";
import { isUnitSystem } from "@/lib/units";

export const runtime = "nodejs";

/**
 * The units toggle, for a signed-in reader: keeps profiles.units (migration 0013) in step with the toggle in the
 * menu bar, so the account, the emails and the report the runner builds (tools/runner/orders.py reads it) use the
 * same units. Signed out, the toggle lives in the browser only and this answers 401 without saving anything.
 */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const body = (await req.json().catch(() => null)) as { units?: unknown } | null;
  if (!isUnitSystem(body?.units)) return NextResponse.json({ error: "units must be us or metric" }, { status: 400 });
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ saved: false }, { status: 401 });
  const { error } = await supabase.from("profiles").update({ units: body.units, updated_at: new Date().toISOString() }).eq("id", user.id);
  if (error) return NextResponse.json({ saved: false }, { status: 500 });
  return NextResponse.json({ saved: true });
}
