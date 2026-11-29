import type { SupabaseClient } from "@supabase/supabase-js";
import { cleanCode, shownAs, type ReferringPartner } from "./rules";

/**
 * The active partner whose link this browser came through, from the
 * sparc_ref cookie's code. Null for no cookie, an unknown code, or a partner
 * who is paused or closed: their link stops counting the moment they are.
 */
export async function referringPartner(admin: SupabaseClient, rawCode: unknown): Promise<ReferringPartner | null> {
  const code = cleanCode(rawCode);
  if (!code) return null;
  const { data, error } = await admin
    .from("partners")
    .select("id, name, organization, show_name")
    .eq("code", code)
    .eq("status", "active")
    .maybeSingle<{ id: string; name: string; organization: string | null; show_name: boolean }>();
  if (error || !data) return null;
  return { id: data.id, shownAs: shownAs(data) };
}
