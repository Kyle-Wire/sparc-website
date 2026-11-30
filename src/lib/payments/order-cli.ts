/**
 * The argument handling and the money decisions of scripts/report-order.ts,
 * kept apart from the script so they are tested without a database or Stripe
 * (order-cli.test.ts; back-end review W21, 29 November 2026). The script
 * reads, calls and prints; everything it decides is decided here.
 */

const ORDER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isOrderId = (s: string | undefined): s is string => !!s && ORDER_ID.test(s);

export type Command =
  | { cmd: "list"; status: string | null }
  | { cmd: "show"; order: string }
  | { cmd: "start"; order: string; note: string | null }
  | { cmd: "deliver"; order: string; pdf: string; note: string | null }
  | { cmd: "cannot-model"; order: string; note: string }
  | { cmd: "cancel"; order: string; note: string | null }
  | { cmd: "feedback"; order: string }
  | { cmd: "package"; order: string; zip: string }
  | { cmd: "update"; order: string; kind: string; pdf: string; whatChanged: string }
  | { cmd: "reissue"; order: string; pdf: string; whatChanged: string }
  | { cmd: "stop-updates"; order: string }
  | { cmd: "progress"; order: string; step: string; state: string }
  | { cmd: "house"; order: string; bundle: string; model: string | null; engine: string | null }
  | { cmd: "reconcile"; minutes: number }
  | { cmd: "emails" }
  | { cmd: "refund"; order: string; amountCents: number | null; reason: string }
  | { cmd: "playground"; order: string; file: string }
  | { cmd: "runs"; request: string | null; status: string | null; note: string | null }
  | { cmd: "home"; order: string; file: string }
  | { cmd: "catalog"; file: string }
  | { cmd: "notes"; mark: { table: "projects" | "observations"; id: string; seq: number } | null };

export type Parsed = { ok: true; command: Command } | { ok: false; error: string };

const STATUSES = ["awaiting_card", "card_saved", "in_progress", "charging", "payment_failed", "delivered", "cannot_model", "cancelled", "refunded", "abandoned"];

/** "$49.50", "49.50", "4950c" (cents) → cents. Null for anything else. */
export function parseAmount(s: string): number | null {
  const cents = /^(\d{1,7})c$/i.exec(s);
  if (cents) return Number(cents[1]) || null;
  const m = /^\$?(\d{1,6})(?:\.(\d{1,2}))?$/.exec(s);
  if (!m) return null;
  const v = Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0") || 0);
  return v > 0 ? v : null;
}

export function parseCommand(argv: string[], stepKeys: readonly string[] = []): Parsed {
  const [cmd, ...rest] = argv;
  const bad = (error: string): Parsed => ({ ok: false, error });
  const need = (n: number) => rest.length >= n;
  const order = rest[0];
  const withOrder = cmd !== "list" && cmd !== "reconcile" && cmd !== "emails" && cmd !== "runs" && cmd !== "catalog" && cmd !== "notes";
  if (!cmd) return bad("Give a command.");
  if (withOrder && !isOrderId(order)) return bad(`${cmd}: the first argument is an order id (a uuid), got ${order ? JSON.stringify(order) : "nothing"}.`);

  switch (cmd) {
    case "list":
      if (rest[0] && !STATUSES.includes(rest[0])) return bad(`list: the status is one of ${STATUSES.join(", ")}.`);
      return { ok: true, command: { cmd, status: rest[0] ?? null } };
    case "show":
    case "feedback":
    case "stop-updates":
      return { ok: true, command: { cmd, order: order! } };
    case "start":
      return { ok: true, command: { cmd, order: order!, note: rest[1] ?? null } };
    case "deliver":
      if (!need(2) || !rest[1].toLowerCase().endsWith(".pdf")) return bad("deliver: give the order and the report PDF.");
      return { ok: true, command: { cmd, order: order!, pdf: rest[1], note: rest[2] ?? null } };
    case "cannot-model":
      if (!rest[1]?.trim()) return bad("cannot-model: say why, in words the buyer reads.");
      return { ok: true, command: { cmd, order: order!, note: rest[1] } };
    case "cancel":
      return { ok: true, command: { cmd, order: order!, note: rest[1] ?? null } };
    case "package":
      if (!rest[1]?.toLowerCase().endsWith(".zip")) return bad("package: give the order and the package zip.");
      return { ok: true, command: { cmd, order: order!, zip: rest[1] } };
    case "update":
      if (!need(4) || !rest[2].toLowerCase().endsWith(".pdf") || !rest[3].trim()) return bad('update: give the order, the kind, the new PDF and, in quotes, what changed.');
      return { ok: true, command: { cmd, order: order!, kind: rest[1], pdf: rest[2], whatChanged: rest[3].trim() } };
    case "reissue":
      if (!need(3) || !rest[1].toLowerCase().endsWith(".pdf") || !rest[2].trim()) return bad('reissue: give the order, the corrected PDF and, in quotes, what was wrong.');
      return { ok: true, command: { cmd, order: order!, pdf: rest[1], whatChanged: rest[2].trim() } };
    case "progress":
      if (!need(3) || (stepKeys.length && !stepKeys.includes(rest[1])) || !["running", "done", "skipped"].includes(rest[2])) {
        return bad(`progress: the step is one of ${stepKeys.join(", ")}; the state is running, done or skipped.`);
      }
      return { ok: true, command: { cmd, order: order!, step: rest[1], state: rest[2] } };
    case "house": {
      if (!rest[1]?.endsWith(".json")) return bad("house: give the order and the house bundle (.json).");
      const [model, engine] = [rest[2] ?? null, rest[3] ?? null];
      if ((model || engine) && (!model || !engine || !engine.endsWith(".js"))) return bad("house: give both the what-if model (.json) and the engine (.js), or neither.");
      return { ok: true, command: { cmd, order: order!, bundle: rest[1], model, engine } };
    }
    case "emails":
      return { ok: true, command: { cmd } };
    case "reconcile": {
      const m = rest[0] === "--minutes" ? Number(rest[1]) : 15;
      if (!Number.isFinite(m) || m < 1) return bad("reconcile: --minutes takes a whole number of minutes.");
      return { ok: true, command: { cmd, minutes: Math.floor(m) } };
    }
    case "refund": {
      let amountCents: number | null = null;
      const args = rest.slice(1);
      const i = args.indexOf("--amount");
      if (i >= 0) {
        amountCents = parseAmount(args[i + 1] ?? "");
        if (amountCents === null) return bad("refund: --amount takes dollars (49.50) or cents (4950c).");
        args.splice(i, 2);
      }
      const reason = args.join(" ").trim();
      if (!reason) return bad('refund: say why, in quotes (it goes on the refund in Stripe and in the order log).');
      return { ok: true, command: { cmd, order: order!, amountCents, reason } };
    }
    case "playground":
      if (!rest[1]?.endsWith(".json")) return bad("playground: give the order and the playground file (.json).");
      return { ok: true, command: { cmd, order: order!, file: rest[1] } };
    case "runs": {
      if (!rest[0]) return { ok: true, command: { cmd, request: null, status: null, note: null } };
      if (!isOrderId(rest[0]) || !["running", "done", "declined"].includes(rest[1] ?? "")) return bad("runs <request id> <running|done|declined> [note]");
      return { ok: true, command: { cmd, request: rest[0], status: rest[1], note: rest[2] ?? null } };
    }
    case "home":
      if (!rest[1]?.endsWith(".json")) return bad("home: give the order and the home record file (home.json).");
      return { ok: true, command: { cmd, order: order!, file: rest[1] } };
    case "catalog":
      if (!rest[0]?.endsWith(".json")) return bad("catalog: give the project catalog file (configs/projects/catalog.json).");
      return { ok: true, command: { cmd, file: rest[0] } };
    case "notes": {
      if (!rest.length) return { ok: true, command: { cmd, mark: null } };
      const [table, id, seq] = rest;
      if ((table !== "projects" && table !== "observations") || !isOrderId(id ?? "") || !/^\d+$/.test(seq ?? ""))
        return bad("notes [<projects|observations> <row id> <record seq>]");
      return { ok: true, command: { cmd, mark: { table, id, seq: Number(seq) } } };
    }
    default:
      return bad(`Unknown command ${JSON.stringify(cmd)}.`);
  }
}

export interface MoneyRow {
  id: string;
  status: string;
  provider_order_id: string | null;
  amount_paid_cents: number | null;
  amount_refunded_cents: number | null;
}

export type RefundPlan =
  | { ok: true; paymentId: string; amountCents: number | null; seq: number; full: boolean; remaining: number }
  | { ok: false; why: string };

/**
 * Whether and how much to refund. The idempotency key's sequence is what was
 * already refunded, so running the same command again before Stripe's
 * webhook lands refunds nothing twice.
 */
export function planRefund(o: MoneyRow, amountCents: number | null): RefundPlan {
  if (o.status !== "delivered") return { ok: false, why: o.status === "refunded" ? "it is already refunded in full" : `the order is ${o.status}, and only a paid, delivered order is refunded (cancel or cannot-model charge nothing)` };
  if (!o.provider_order_id || !o.amount_paid_cents) return { ok: false, why: "no payment is on record for it" };
  const already = o.amount_refunded_cents ?? 0;
  const remaining = o.amount_paid_cents - already;
  if (remaining <= 0) return { ok: false, why: "everything paid has been refunded already" };
  if (amountCents !== null && amountCents > remaining) return { ok: false, why: `that is more than is left to refund (${remaining} cents)` };
  const full = amountCents === null || amountCents === remaining;
  // Stripe refunds whatever is left when no amount is given.
  return { ok: true, paymentId: o.provider_order_id, amountCents: full ? null : amountCents, seq: already, full, remaining };
}

export type ReconcileAction =
  | { act: "record_paid"; paymentId: string }
  | { act: "flag_double"; paymentId: string; count: number }
  | { act: "rerun_deliver" }
  | { act: "wait" };

/**
 * An order left in `charging` (the deliver step crashed or lost its answer)
 * or `payment_failed`: what Stripe says decides. A payment found is recorded
 * through the same state machine as the webhook; none found after the wait
 * means deliver is safe to run again (the same attempt's idempotency key and
 * the search inside chargeSavedCard keep it from charging twice).
 */
export function reconcileAction(o: { status: string; charge_attempted_at: string | null }, paid: { paymentId: string; count: number } | null, now: Date, minutes: number): ReconcileAction {
  if (paid && paid.count > 1) return { act: "flag_double", paymentId: paid.paymentId, count: paid.count };
  if (paid) return { act: "record_paid", paymentId: paid.paymentId };
  if (o.status !== "charging") return { act: "wait" };
  const at = o.charge_attempted_at ? Date.parse(o.charge_attempted_at) : 0;
  return now.getTime() - at >= minutes * 60_000 ? { act: "rerun_deliver" } : { act: "wait" };
}
