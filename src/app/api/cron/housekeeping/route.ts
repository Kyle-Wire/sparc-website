import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { paymentProvider } from "@/lib/payments";
import { cronAuthorised } from "@/lib/cron-auth";
import { housekeeping, needsPerson, summary } from "@/lib/ops/housekeeping";
import { providerStripe, supabaseStore } from "@/lib/ops/housekeeping-store";
import { opsAlert } from "@/lib/ops/alert";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Daily (vercel.json, 13:30 UTC = 8:30 AM Eastern): src/lib/ops/housekeeping.ts.
// An ops alert goes only when something needs a person (a charge stuck with
// no payment at Stripe, a double payment, an error).
export async function GET(req: NextRequest) {
  if (!cronAuthorised(req.headers.get("authorization"))) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const admin = createSupabaseAdminClient();
  const provider = paymentProvider();
  const r = await housekeeping(supabaseStore(admin), process.env.STRIPE_SECRET_KEY ? providerStripe(provider) : null);
  const lines = summary(r);
  console.info(`[housekeeping] ${lines.join(" | ")}`);
  if (needsPerson(r)) {
    await opsAlert({ key: `housekeeping:${new Date().toISOString().slice(0, 10)}`, subject: "Daily housekeeping needs a look", lines }, { admin });
  }
  return NextResponse.json({ ...r, summary: lines }, { headers: { "Cache-Control": "no-store" } });
}
