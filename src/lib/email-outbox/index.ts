/**
 * The buyer-email outbox (back-end review W3, migration 0024).
 *
 * An email that follows an order's move is written to email_log as "pending",
 * with its template and props, before it is sent; it turns "sent" when Resend
 * accepts it. A send that fails stays in the log and is retried by
 * retryPending() from both daily crons and after each Stripe webhook, with
 * backoff (RETRY_MINUTES), until MAX_ATTEMPTS, when it turns "gave_up" and the
 * ops inbox hears. The key (lifecycle/schedule.ts keyFor) keeps it to one
 * email per key however many times the caller runs.
 *
 * The recipient is not stored: each try reads it from the buyer's account.
 * Before 0024 is applied the extra columns are missing; sendOnce then sends
 * directly and logs as before, so nothing breaks in between.
 *
 * Kept free of Next and Resend imports (they are passed in) so the rules are
 * tested without a network.
 */
import type { EmailTemplate, SendEmailResult } from "@/lib/email";

export const MAX_ATTEMPTS = 6;
/** Minutes to wait after the n-th failed try (n = 1, 2, ...): about 4 days in all with twice-daily crons. */
export const RETRY_MINUTES = [10, 60, 6 * 60, 24 * 60, 48 * 60];

export type OutboxStatus = "pending" | "sent" | "failed" | "gave_up";

export interface OutboxRow {
  key: string;
  kind: string;
  order_id: string | null;
  user_id: string | null;
  test_mode: boolean;
  status: OutboxStatus;
  template: string | null;
  props: Record<string, unknown> | null;
  attempts: number;
  next_try_at: string | null;
}

/** Everything the outbox needs from the outside world: the database, Resend, the buyer's address and the clock. */
export interface OutboxDeps {
  get(key: string): Promise<{ row: Partial<OutboxRow> | null; columns: boolean }>;
  insert(row: OutboxRow): Promise<"ok" | "exists" | "no_columns">;
  update(key: string, patch: Record<string, unknown>): Promise<void>;
  due(nowIso: string, limit: number): Promise<OutboxRow[]>;
  legacyLog(key: string, kind: string, o: { id: string; user_id: string; test_mode?: boolean | null }, providerId?: string): Promise<void>;
  emailOf(userId: string): Promise<string | null>;
  send(args: EmailTemplate & { to: string; refId: string; replyTo?: string }): Promise<SendEmailResult>;
  alert?(key: string, subject: string, lines: string[]): Promise<unknown>;
  now?(): Date;
}

export interface SendOnce {
  key: string;
  kind: string;
  order: { id: string; user_id: string; test_mode?: boolean | null };
  email: EmailTemplate;
  replyTo?: string;
}

export function nextTry(attempts: number, now: Date): string | null {
  if (attempts >= MAX_ATTEMPTS) return null;
  const m = RETRY_MINUTES[Math.min(attempts - 1, RETRY_MINUTES.length - 1)] ?? RETRY_MINUTES[RETRY_MINUTES.length - 1];
  return new Date(now.getTime() + m * 60_000).toISOString();
}

/** A row that was "sent" before 0024 has no status column value other than the default: it counts as sent. */
const done = (r: Partial<OutboxRow> | null) => !!r && (r.status === undefined || r.status === "sent" || r.status === "gave_up");

async function attempt(deps: OutboxDeps, row: OutboxRow, to: string | null, replyTo?: string): Promise<OutboxStatus> {
  const now = (deps.now ?? (() => new Date()))();
  const attempts = row.attempts + 1;
  const r: SendEmailResult = to
    ? await deps.send({ ...(({ template: row.template, props: row.props }) as unknown as EmailTemplate), to, refId: row.key, replyTo })
        .catch((e: unknown) => ({ ok: false, error: (e as Error).message }))
    : { ok: false, error: "the buyer's account has no email" };
  if (r.ok) {
    await deps.update(row.key, { status: "sent", provider_id: r.id ?? null, sent_at: now.toISOString(), attempts, last_error: null, next_try_at: null });
    return "sent";
  }
  const next = nextTry(attempts, now);
  const status: OutboxStatus = next ? "failed" : "gave_up";
  await deps.update(row.key, { status, attempts, last_error: (r.error ?? "send failed").slice(0, 500), next_try_at: next });
  if (!next && deps.alert) {
    await deps.alert(`email-gave-up:${row.key}`, "A buyer email could not be sent", [
      `Email: ${row.kind} (${row.key})`,
      `Order: ${row.order_id ?? "-"}`,
      `Tries: ${attempts}. Last error: ${r.error ?? "send failed"}`,
      "Send it by hand, or fix the cause and set its email_log row back to status 'failed' with next_try_at now.",
    ]);
  }
  return status;
}

/** Log, then send, an email at most once per key. Returns what happened to it. */
export async function sendOnce(deps: OutboxDeps, s: SendOnce): Promise<OutboxStatus | "skipped"> {
  const seen = await deps.get(s.key);
  if (done(seen.row)) return "skipped";
  if (!seen.columns) {
    // 0024 not applied yet: the old way (send, then log on success).
    const to = await deps.emailOf(s.order.user_id);
    if (!to) return "failed";
    const r = await deps.send({ ...s.email, to, refId: s.key, replyTo: s.replyTo }).catch((e: unknown) => ({ ok: false, error: (e as Error).message }) as SendEmailResult);
    if (r.ok) await deps.legacyLog(s.key, s.kind, s.order, r.id);
    return r.ok ? "sent" : "failed";
  }
  const row: OutboxRow = {
    key: s.key, kind: s.kind, order_id: s.order.id, user_id: s.order.user_id, test_mode: s.order.test_mode === true,
    status: "pending", template: s.email.template, props: s.email.props as unknown as Record<string, unknown>, attempts: (seen.row?.attempts as number) ?? 0,
    // a retry may pick it up only after the first try has surely ended (a crash between log and send)
    next_try_at: new Date((deps.now ?? (() => new Date()))().getTime() + RETRY_MINUTES[0] * 60_000).toISOString(),
  };
  if (!seen.row) {
    const ins = await deps.insert(row);
    if (ins === "exists") return "skipped";             // another process logged it a moment ago and is sending it
  }
  return attempt(deps, row, await deps.emailOf(s.order.user_id), s.replyTo);
}

/** Send again every pending or failed email whose time has come. Returns counts by outcome. */
export async function retryPending(deps: OutboxDeps, limit = 50): Promise<Record<OutboxStatus, number>> {
  const out: Record<OutboxStatus, number> = { pending: 0, sent: 0, failed: 0, gave_up: 0 };
  const now = (deps.now ?? (() => new Date()))();
  for (const row of await deps.due(now.toISOString(), limit)) {
    if (!row.template || !row.user_id) continue;
    out[await attempt(deps, row, await deps.emailOf(row.user_id))] += 1;
  }
  return out;
}
