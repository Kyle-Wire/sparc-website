import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { paymentProvider } from "@/lib/payments";
import { cronAuthorised } from "@/lib/cron-auth";
import { dueAlert, housekeeping, needsPerson, summary } from "@/lib/ops/housekeeping";
import { countsTestOrders } from "@/lib/payments/capacity";
import { providerStripe, supabaseStore } from "@/lib/ops/housekeeping-store";
import { opsAlert } from "@/lib/ops/alert";
import { retryPending } from "@/lib/email-outbox";
import { supabaseOutbox } from "@/lib/email-outbox/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Daily (vercel.json, 13:30 UTC = 8:30 AM Eastern): src/lib/ops/housekeeping.ts.
// An ops alert goes only when something needs a person (a charge stuck with
// no payment at Stripe, a double payment, an error). A second alert lists
// orders whose promised date is within a working day or past (step 6), so a
// late order is noticed even when the PC that makes the reports is off.
export async function GET(req: NextRequest) {
  if (!cronAuthorised(req.headers.get("authorization"))) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const admin = createSupabaseAdminClient();
  const provider = paymentProvider();
  const r = await housekeeping(supabaseStore(admin), process.env.STRIPE_SECRET_KEY ? providerStripe(provider) : null);
  // the second daily pass over failed buyer emails (W3); the lifecycle cron is the first
  const retried = await retryPending(supabaseOutbox(admin)).catch((e) => ({ error: (e as Error).message }));
  const lines = [...summary(r), `emails retried: ${JSON.stringify(retried)}`];
  console.info(`[housekeeping] ${lines.join(" | ")}`);
  if (needsPerson(r)) {
    await opsAlert({ key: `housekeeping:${new Date().toISOString().slice(0, 10)}`, subject: "Daily housekeeping needs a look", lines }, { admin });
  }
  const due = dueAlert(r, new Date(), { includeTest: countsTestOrders() });
  if (due) await opsAlert(due, { admin });
  return NextResponse.json({ ...r, summary: lines }, { headers: { "Cache-Control": "no-store" } });
}
