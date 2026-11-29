/**
 * Server-only reads and writes for share links. The buyer's own list is read
 * through their session (row level security); making, turning off and opening
 * a link go through the service role, each behind its own check
 * (supabase/migrations/0015_report_shares.sql).
 */
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { SITE_URL } from "@/lib/brand";
import type { Audience, ShareInput, ShareRow } from "./shares";
import { openShareToken, shareSecret, sharePath, signShare } from "./token";

export const SHARE_FIELDS = "id,order_id,audience,recipient,note,show_house,allow_full,expires_at,revoked_at,created_at,view_count,last_viewed_at";

/** The full link for a share, or null when sharing is not set up on this server. */
export function shareUrl(id: string): string | null {
  const secret = shareSecret();
  return secret ? `${SITE_URL}${sharePath(signShare(id, secret))}` : null;
}

export async function ownShares(orderId: string): Promise<ShareRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("report_shares").select(SHARE_FIELDS).eq("order_id", orderId).order("created_at", { ascending: false }).limit(100);
  return (data ?? []) as ShareRow[];
}

export async function createShare(userId: string, orderId: string, s: ShareInput): Promise<{ id: string } | { error: string }> {
  const { data, error } = await createSupabaseAdminClient().rpc("create_report_share", {
    p_user_id: userId,
    p_order_id: orderId,
    p_audience: s.audience,
    p_recipient: s.recipient ?? "",
    p_note: s.note ?? "",
    p_show_house: s.showHouse,
    p_allow_full: s.allowFull,
    p_days: s.days,
  });
  if (error) return { error: "failed" };
  const v = String(data);
  return /^[0-9a-f-]{36}$/i.test(v) ? { id: v } : { error: v };
}

export async function revokeShare(userId: string, shareId: string): Promise<boolean> {
  const { data, error } = await createSupabaseAdminClient()
    .from("report_shares")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", shareId)
    .eq("user_id", userId)
    .is("revoked_at", null)
    .select("id");
  return !error && (data?.length ?? 0) > 0;
}

export interface OpenShare {
  id: string;
  order_id: string;
  user_id: string;
  audience: Audience;
  recipient: string | null;
  note: string | null;
  show_house: boolean;
  allow_full: boolean;
  expires_at: string;
  address: string;
  report_path: string | null;
  delivered_at: string | null;
}

/**
 * The share a token opens, or null for anything else: a bad or forged token,
 * a link turned off or run out, a refunded order, or sharing not set up.
 * Every failure looks the same from outside.
 */
export async function openShare(token: string, opts: { count: boolean }): Promise<OpenShare | null> {
  const secret = shareSecret();
  if (!secret) return null;
  const id = openShareToken(token, secret);
  if (!id) return null;
  try {
    const { data, error } = await createSupabaseAdminClient().rpc("open_report_share", { p_id: id, p_count: opts.count });
    if (error || !Array.isArray(data) || !data.length) return null;
    return data[0] as OpenShare;
  } catch {
    return null;
  }
}

/** The owner's first name for the greeting, from their profile, or null. Never their email. */
export async function ownerFirstName(userId: string): Promise<string | null> {
  try {
    const { data } = await createSupabaseAdminClient().from("profiles").select("display_name,full_name").eq("id", userId).maybeSingle<{ display_name: string | null; full_name: string | null }>();
    const n = (data?.display_name || data?.full_name || "").trim().split(/\s+/)[0];
    return n ? n.slice(0, 40) : null;
  } catch {
    return null;
  }
}
