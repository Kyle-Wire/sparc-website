/**
 * housekeeping.ts's store and Stripe, on the real Supabase (service role) and
 * the payment provider. Kept thin: the decisions are in housekeeping.ts.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { PaymentProvider } from "@/lib/payments/provider";
import { notifyReportEvent } from "@/lib/payments/notify";
import type { HkOrder, HkStore, HkStripe } from "./housekeeping";
import type { HkOwed } from "./housekeeping";
import { OWED, UNSOLD } from "./housekeeping";

const COLS = "id,status,user_id,former_user_id,provider_customer_id,provider_setup_id,test_mode,charge_attempted_at";

export function supabaseStore(db: SupabaseClient): HkStore {
  const now = () => new Date().toISOString();
  return {
    async abandonOpenCardPages(olderThan) {
      const { data, error } = await db.from("report_orders").update({ status: "abandoned", updated_at: now() })
        .eq("status", "awaiting_card").lt("created_at", olderThan.toISOString()).select("id");
      if (error) throw error;
      return data?.length ?? 0;
    },
    async unsoldToPurge(quietSince) {
      const { data, error } = await db.from("report_orders").select(COLS)
        .in("status", [...UNSOLD]).is("purged_at", null).lt("updated_at", quietSince.toISOString()).limit(200);
      if (error) throw error;
      return (data ?? []) as HkOrder[];
    },
    async detachedToErase(at) {
      const { data, error } = await db.from("report_orders").select(COLS)
        .is("user_id", null).is("purged_at", null).lt("erase_after", at.toISOString()).limit(200);
      if (error) throw error;
      return (data ?? []) as HkOrder[];
    },
    async purge(id, address, customerDeleted) {
      const { error } = await db.from("report_orders").update({
        address, house_facts: null, note: null, inspection_deadline: null, purged_at: now(),
        ...(customerDeleted ? { stripe_customer_deleted_at: now() } : {}),
      }).eq("id", id);
      if (error) throw error;
    },
    async removeFiles(userId, orderId) {
      const { data, error } = await db.storage.from("reports").list(userId, { limit: 1000, search: orderId });
      if (error) throw error;
      const paths = (data ?? []).filter((f) => f.name.startsWith(orderId)).map((f) => `${userId}/${f.name}`);
      if (paths.length) {
        const r = await db.storage.from("reports").remove(paths);
        if (r.error) throw r.error;
      }
      return paths.length;
    },
    async waitingOnPayment() {
      const { data, error } = await db.from("report_orders").select(COLS).in("status", ["charging", "payment_failed"]).limit(200);
      if (error) throw error;
      return (data ?? []) as HkOrder[];
    },
    async recordPaid(o, p) {
      const { data, error } = await db.rpc("apply_payment_event", {
        p_provider: "stripe",
        // The same key as scripts/report-order.ts uses for this payment, so
        // the script, the cron and the webhook record it once between them.
        p_event_key: `deliver:${p.paymentId}:order_paid`,
        p_event_name: "housekeeping.order_paid",
        p_kind: "order_paid",
        p_order_id: o.id,
        p_user_id: o.user_id,
        p_provider_order_id: p.paymentId,
        p_provider_order_number: null,
        p_amount_cents: p.amountCents,
        p_currency: p.currency,
        p_test_mode: Boolean(o.test_mode),
        p_receipt_url: p.receiptUrl,
        p_error: null,
      });
      if (error) throw error;
      return String(data);
    },
    async notifyPaid(orderId) {
      await notifyReportEvent(db, orderId, "delivered");
    },
    async sweepCounts(olderThan) {
      const { data, error } = await db.from("request_counts").delete().lt("window_start", olderThan.toISOString()).select("bucket");
      if (error) throw error;
      return data?.length ?? 0;
    },
    async owed() {
      const { data, error } = await db.from("report_orders").select("id,status,rush,card_saved_at,created_at,test_mode")
        .in("status", [...OWED]).order("created_at", { ascending: true }).limit(200);
      if (error) throw error;
      return (data ?? []) as HkOwed[];
    },
  };
}

export function providerStripe(p: PaymentProvider): HkStripe {
  return {
    deleteCustomer: (c, o) => p.deleteCustomer(c, o),
    findPaidPayment: (o) => p.findPaidPayment(o),
    async forgetCardFor(o) {
      const setup = (o as HkOrder & { provider_setup_id?: string | null }).provider_setup_id;
      if (setup) await p.forgetCard(setup);
    },
  };
}
