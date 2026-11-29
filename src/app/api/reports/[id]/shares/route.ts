import { NextRequest, NextResponse } from "next/server";
import { isSameOrigin } from "@/lib/require-same-origin";
import { checkRateLimit } from "@/lib/rate-limit";
import { ownOrder } from "@/lib/house/server";
import { parseShareForm } from "@/lib/share/shares";
import { createShare } from "@/lib/share/server";
import { shareSecret } from "@/lib/share/token";

export const runtime = "nodejs";

// POST from "Make the link" on /account/house/[id]/share. Only the buyer's own
// delivered order; create_report_share checks that again under a lock and
// caps live links per house (supabase/migrations/0015_report_shares.sql).
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const page = `/account/house/${id}/share`;
  const back = (q: string) => NextResponse.redirect(new URL(`${page}?${q}`, req.url), { status: 303 });
  if (!isSameOrigin(req)) return NextResponse.json({ error: "cross-origin" }, { status: 403 });

  const own = await ownOrder(id);
  if (!own) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (!shareSecret()) return back("error=off");
  const rl = await checkRateLimit("apiWrite", `report-share:${own.userId}`);
  if (!rl.ok) return back("error=busy");

  const made = await createShare(own.userId, id, parseShareForm(await req.formData()));
  if ("error" in made) return back(`error=${encodeURIComponent(made.error)}`);
  return back(`made=${made.id}#made`);
}
