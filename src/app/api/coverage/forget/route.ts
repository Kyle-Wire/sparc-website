// POST from /check/forget: deletes what the address check kept for one email
// (migration 0016): the row is deleted, email, block and result together.

import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { isSameOrigin } from "@/lib/require-same-origin";

export const runtime = "nodejs";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: NextRequest) {
  const back = (state: string) => NextResponse.redirect(new URL(`/check/forget?done=${state}`, req.url), { status: 303 });
  if (!isSameOrigin(req)) return NextResponse.json({ error: "cross-origin" }, { status: 403 });
  const form = await req.formData();
  const token = String(form.get("token") ?? "");
  if (!UUID.test(token)) return back("bad");
  try {
    const admin = createSupabaseAdminClient();
    const { error } = await admin
      .from("coverage_leads")
      .delete()
      .eq("unsubscribe_token", token);
    if (error) throw error;
    return back("1");
  } catch (err) {
    console.error("[coverage/forget] failed:", err);
    return back("error");
  }
}
