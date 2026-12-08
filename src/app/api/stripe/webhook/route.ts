import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { paymentProvider } from "@/lib/payments";
import { decide } from "@/lib/payments/webhook";
import { notifyDispute, notifyReportEvent } from "@/lib/payments/notify";
import { retryPending } from "@/lib/email-outbox";
import { supabaseOutbox } from "@/lib/email-outbox/supabase";
import { BAD_SIGNATURE_ALERT, opsAlert, outcomeNeedsPerson } from "@/lib/ops/alert";

export const runtime = "nodejs";

// Stripe's webhook for house report orders. Endpoint:
//   https://sparclabs.co/api/stripe/webhook
// Events: checkout.session.completed (the card saved at order),
// payment_intent.succeeded (the charge on delivery, or the buyer paying from
// their account), payment_intent.payment_failed, charge.refunded (full or
// partial), and the disputes: charge.dispute.created, .updated, .closed,
// .funds_withdrawn, .funds_reinstated. The signature is checked over the raw
// body; the event goes through src/lib/payments/webhook.ts and
// apply_payment_event (migrations 0008, 0022), which applies each event once
// however often Stripe resends it. Anything a person must look at (review,
// an unknown order, a dispute, a failure on our side) also sends one ops alert
// (src/lib/ops/alert.ts).
export async function POST(req: NextRequest) {
  const raw = await req.text();
  const provider = paymentProvider();
  const event = provider.verifyAndParse(raw, req.headers);
  if (!event) {
    // A wrong STRIPE_WEBHOOK_SECRET fails every event, and Stripe only shows
    // that in its Dashboard: say so once per 12 h. Nothing from the request
    // goes into the alert or the log (it is unverified).
    await badSignatureAlert();
    return NextResponse.json({ error: "invalid signature" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const d = await decide(event, provider, async ({ provider: p, event: e }) => {
    const { data, error } = await admin.rpc("apply_payment_event", {
      p_provider: p,
      p_event_key: e.eventKey,
      p_event_name: e.eventName,
      p_kind: e.kind,
      p_order_id: e.orderId,
      p_user_id: e.userId,
      p_provider_order_id: e.providerOrderId,
      p_provider_order_number: e.providerOrderNumber,
      p_amount_cents: e.amountCents,
      p_currency: e.currency,
      p_test_mode: e.testMode,
      p_receipt_url: e.receiptUrl,
      p_customer_id: e.customerId ?? null,
      p_setup_id: e.setupId ?? null,
      p_error: e.error ?? null,
    });
    if (error) throw error;
    return String(data);
  });

  console.info(`[payments] ${event.eventName} ${event.eventKey} order=${event.orderId ?? "?"} -> ${d.outcome}`);
  if (event.eventName === "charge.dispute.created" && d.outcome !== "duplicate") {
    // The inbox hears at once, with the evidence deadline.
    const dd = disputeOf(raw);
    if (dd) await notifyDispute({ ...dd, testMode: event.testMode }).catch((e) => console.warn("[payments] dispute notify failed:", e));
  }
  if (outcomeNeedsPerson(d.outcome)) {
    await opsAlert({
      key: `webhook:${d.outcome}:${event.orderId ?? event.providerOrderId ?? event.eventKey}`,
      subject: `Stripe ${event.eventName}: ${d.outcome}${event.testMode ? " (test)" : ""}`,
      lines: [
        `Event: ${event.eventName} ${event.eventKey}`,
        `Order: ${event.orderId ?? "(matched on the payment)"}`,
        event.providerOrderId ? `Payment: ${event.providerOrderId}` : null,
        `Outcome: ${d.outcome}`,
        d.outcome === "apply_failed" ? "The database did not answer; Stripe will retry. Check Supabase." : "Look at the order: npx tsx scripts/report-order.ts show <order> (needs_review says why).",
      ],
    }, { admin: d.outcome === "apply_failed" ? null : admin });
  }
  if (d.notify) {
    const orderId = event.orderId ?? (await orderForPayment(admin, event.providerOrderId));
    // Never fail the webhook on an email: the order has already moved.
    if (orderId) await notifyReportEvent(admin, orderId, d.notify).catch((e) => console.warn("[payments] notify failed:", e));
  }
  // a webhook is a good moment to retry a few buyer emails whose time has come (W3); never fails the webhook
  await retryPending(supabaseOutbox(admin), 5).catch((e) => console.warn("[outbox] retry failed:", e));
  return NextResponse.json({ received: true, outcome: d.outcome }, { status: d.status });
}

async function badSignatureAlert(): Promise<void> {
  let admin: ReturnType<typeof createSupabaseAdminClient> | null = null;
  try {
    admin = createSupabaseAdminClient();
  } catch {
    admin = null; // the alert still goes, without the 12 h memory
  }
  await opsAlert(BAD_SIGNATURE_ALERT, { admin });
}

async function orderForPayment(admin: ReturnType<typeof createSupabaseAdminClient>, paymentId: string): Promise<string | null> {
  const { data } = await admin.from("report_orders").select("id").eq("provider", "stripe").eq("provider_order_id", paymentId).maybeSingle<{ id: string }>();
  return data?.id ?? null;
}

/** The fields a person needs from a charge.dispute.created event. */
function disputeOf(raw: string): { id: string; amountCents: number | null; currency: string | null; reason: string | null; dueBy: number | null; paymentId: string | null } | null {
  try {
    const o = JSON.parse(raw)?.data?.object;
    if (!o?.id) return null;
    return {
      id: String(o.id),
      amountCents: typeof o.amount === "number" ? o.amount : null,
      currency: o.currency ? String(o.currency) : null,
      reason: o.reason ? String(o.reason) : null,
      dueBy: typeof o.evidence_details?.due_by === "number" ? o.evidence_details.due_by : null,
      paymentId: o.payment_intent ? String(typeof o.payment_intent === "object" ? o.payment_intent.id : o.payment_intent) : null,
    };
  } catch {
    return null;
  }
}
