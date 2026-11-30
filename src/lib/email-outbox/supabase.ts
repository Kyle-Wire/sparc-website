/** OutboxDeps on Supabase (service role) and Resend: what the webhook, the crons and scripts/report-order.ts use. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendEmail } from "@/lib/email";
import { opsAlert } from "@/lib/ops/alert";
import type { OutboxDeps, OutboxRow } from "./index";

const COLS = "key,kind,order_id,user_id,test_mode,status,template,props,attempts,next_try_at";
const missingColumn = (e: { code?: string; message?: string } | null) => !!e && (e.code === "42703" || /column .* does not exist/i.test(e.message ?? ""));

export function supabaseOutbox(db: SupabaseClient): OutboxDeps {
  return {
    async get(key) {
      const { data, error } = await db.from("email_log").select(COLS).eq("key", key).maybeSingle<OutboxRow>();
      if (missingColumn(error)) {
        const old = await db.from("email_log").select("key").eq("key", key).maybeSingle();
        return { row: old.data ? {} : null, columns: false };
      }
      if (error) throw new Error(`email_log: ${error.message}`);
      return { row: data, columns: true };
    },
    async insert(row) {
      const { error } = await db.from("email_log").insert({ ...row, sent_at: null });
      if (!error) return "ok";
      if (error.code === "23505") return "exists";
      if (missingColumn(error)) return "no_columns";
      throw new Error(`email_log insert: ${error.message}`);
    },
    async update(key, patch) {
      const { error } = await db.from("email_log").update(patch).eq("key", key);
      if (error) console.warn(`[outbox] ${key}: ${error.message}`);
    },
    async due(nowIso, limit) {
      const { data, error } = await db.from("email_log").select(COLS).in("status", ["pending", "failed"]).lte("next_try_at", nowIso)
        .order("next_try_at", { ascending: true }).limit(limit).returns<OutboxRow[]>();
      if (missingColumn(error)) return [];
      if (error) throw new Error(`email_log due: ${error.message}`);
      return data ?? [];
    },
    async legacyLog(key, kind, o, providerId) {
      const { error } = await db.from("email_log").insert({ key, kind, order_id: o.id, user_id: o.user_id, provider_id: providerId ?? null, test_mode: o.test_mode === true });
      if (error && error.code !== "23505") console.warn(`[email_log] ${key}: ${error.message}`);
    },
    async emailOf(userId) {
      const { data } = await db.auth.admin.getUserById(userId);
      return data?.user?.email ?? null;
    },
    send: (args) => sendEmail(args as Parameters<typeof sendEmail>[0]),
    alert: (key, subject, lines) => opsAlert({ key, subject, lines }, { admin: db }),
  };
}
