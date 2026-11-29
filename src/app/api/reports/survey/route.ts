import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { isSameOrigin } from "@/lib/require-same-origin";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";
import { surveyLinkValid } from "@/lib/survey/link";
import { ORDER_ID } from "@/lib/survey/token";
import { checkSurvey } from "@/lib/survey/answers";

export const runtime = "nodejs";

// POST from /report/survey/<order>. The token proves the email was ours to
// this buyer. One row per order; answering again replaces it.
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "cross-origin" }, { status: 403 });
  const rl = await checkRateLimit("publicForm", `survey:${clientIp(req)}`);

  const form = await req.formData();
  const order = String(form.get("order") ?? "");
  const token = String(form.get("t") ?? "");
  if (!ORDER_ID.test(order) || !surveyLinkValid(order, token)) {
    return NextResponse.json({ error: "link" }, { status: 403 });
  }
  const back = (q: Record<string, string>) => {
    const u = new URL(`/report/survey/${order}`, req.url);
    u.searchParams.set("t", token);
    for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v);
    return NextResponse.redirect(u, { status: 303 });
  };
  if (!rl.ok) return back({ error: "save" });

  const checked = checkSurvey((k) => form.get(k));
  if (!checked.ok) return back({ error: checked.error });

  try {
    const db = createSupabaseAdminClient();
    const { data: o } = await db.from("report_orders").select("status").eq("id", order).maybeSingle<{ status: string }>();
    if (!o || (o.status !== "delivered" && o.status !== "refunded")) return back({});
    const { error } = await db
      .from("report_surveys")
      .upsert({ order_id: order, ...checked.value, updated_at: new Date().toISOString() }, { onConflict: "order_id" });
    if (error) throw error;
  } catch (err) {
    console.error("[reports/survey] save failed:", err instanceof Error ? err.message : err);
    return back({ error: "save" });
  }
  return back({ done: "1" });
}
