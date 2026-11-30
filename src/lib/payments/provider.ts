/**
 * One shape for a payment provider, so the order flow does not care which one
 * takes the money.
 *
 * Kyle, 22 November 2026: Stripe, and the buyer is charged when the report is
 * ready, not when they order. (Lemon Squeezy, which the site was first wired
 * for, closed new store sign-ups on 16 November 2026 and stops processing
 * payments on 31 March 2027. Stripe Managed Payments refuses products with
 * "human intervention", and its Checkout cannot save a card for later; see
 * docs/payments.md.) Stripe is the one adapter; the interface stays so the
 * order table, pages and fulfilment script never name a provider.
 */

import type { LotBand } from "./catalog";

export type ProviderId = "stripe";

/** At order: save the buyer's card. Nothing is charged. */
export interface CheckoutRequest {
  /** Our report_orders.id. The only thing we trust back from the provider. */
  orderId: string;
  userId: string;
  email: string;
  /** Where the buyer lands after saving the card. */
  successUrl: string;
  /** Where the buyer lands if they back out. */
  cancelUrl: string;
  /** The buyer chose rush: the words above the Save button name the rush fee. */
  rush?: boolean;
  /** The lot's size band (D85): the words above the Save button name its fee. */
  lotBand?: LotBand;
}

/** After a failed charge: a page where the buyer pays for the finished report. */
export interface PayLinkRequest {
  orderId: string;
  userId: string;
  customerId: string;
  /** Counts the tries, so a new link is a new session. */
  attempt: number;
  /** The rush fee owed (report_orders.rush_fee_cents); 0 or absent for none. */
  rushFeeCents?: number;
  /** The lot band and its fee (report_orders.lot_band, lot_fee_cents); 0 or absent for none. */
  lotBand?: LotBand;
  lotFeeCents?: number;
  successUrl: string;
  cancelUrl: string;
}

/** On delivery: charge the card saved at order, plus any sales tax. */
export interface ChargeRequest {
  orderId: string;
  userId: string;
  customerId: string;
  setupId: string;
  /** 0 for the first try; the same number never charges twice. */
  attempt: number;
  /** A rush fee to add (RUSH.priceCents when a rush is on time); 0 or absent for none. */
  rushFeeCents?: number;
  /** The lot band and its fee (LOT_BANDS in catalog.ts); 0 or absent for a normal lot. */
  lotBand?: LotBand;
  lotFeeCents?: number;
}

export type ChargeResult =
  | { ok: true; paymentId: string; amountCents: number; taxCents: number; currency: string; receiptUrl: string | null; testMode: boolean; alreadyPaid?: boolean }
  | { ok: false; paymentId: string | null; error: string; code: string | null; testMode: boolean };

/** A verified provider event, reduced to what the order needs. */
export interface PaymentEvent {
  kind: "card_saved" | "order_paid" | "charge_failed" | "order_refunded" | "partial_refund" | "dispute" | "other";
  /** Unique per event: a resend has the same key. */
  eventKey: string;
  eventName: string;
  /** Our order id. A refund may not carry it; it is then matched on providerOrderId. */
  orderId: string | null;
  userId: string | null;
  /** The provider's payment id (Stripe: the PaymentIntent). Empty for card_saved. */
  providerOrderId: string;
  /** A second reference for a person (Stripe: the Checkout Session or charge id). */
  providerOrderNumber: string | null;
  /** In minor units (cents). */
  amountCents: number | null;
  currency: string | null;
  testMode: boolean;
  receiptUrl: string | null;
  /** What was bought, as we tagged it at checkout. */
  productId: string | null;
  /** card_saved: the provider's customer and the setup that saved the card. */
  customerId?: string | null;
  setupId?: string | null;
  /** charge_failed: the reason, in words the buyer can read. dispute: the dispute's state. */
  error?: string | null;
}

/** A payment Stripe already took for an order (found by searching its metadata). */
export interface PaidPayment {
  paymentId: string;
  amountCents: number;
  currency: string;
  receiptUrl: string | null;
  /** More than one means the buyer paid twice: a person refunds one. */
  count: number;
}

export interface RefundRequest {
  orderId: string;
  paymentId: string;
  /** Leave out for a full refund. */
  amountCents?: number | null;
  /** Counts this order's refunds, so a rerun never refunds twice. */
  seq: number;
  reason: string;
}

export interface PaymentProvider {
  id: ProviderId;
  /** True when every setting the provider needs is present. */
  configured(): boolean;
  /** A checkout page that saves the buyer's card without charging it. */
  createCheckout(req: CheckoutRequest): Promise<string>;
  /** A checkout page that charges for a finished report. Keep the session id: it is expired before any retry. */
  createPayLink(req: PayLinkRequest): Promise<{ url: string; sessionId: string }>;
  /** Close an open pay link. "complete" means it was already paid. */
  expireSession(sessionId: string): Promise<"expired" | "complete">;
  /** A succeeded payment for this order, if Stripe has one. Null when none (or the search failed). */
  findPaidPayment(orderId: string): Promise<PaidPayment | null>;
  /** Delete the order's customer (and so its saved card). By id, or found by the order's metadata. */
  deleteCustomer(customerId: string | null, orderId?: string): Promise<boolean>;
  /** Refund a payment, in full or in part. */
  refund(req: RefundRequest): Promise<{ refundId: string; status: string; amountCents: number }>;
  /** Charge the saved card. Never throws for a decline: that is a result. */
  chargeSavedCard(req: ChargeRequest): Promise<ChargeResult>;
  /** Remove the saved card (after a cancel, or when we cannot make the report). */
  forgetCard(setupId: string): Promise<void>;
  /**
   * Check the signature over the raw body and parse it. Null means the
   * signature failed: answer 400 and do nothing else.
   */
  verifyAndParse(rawBody: string, headers: Headers, nowSeconds?: number): PaymentEvent | null;
  /** Whether test-mode events may count as payments (only while the keys are test keys). */
  acceptsTestEvents(): boolean;
}
