// The address check's email opt-in, checked on the server. Pure.

import { parsePlaceSlug, placeSlug } from "../place/coords";

/** The words beside the one optional box. Stored with the row (migration 0016),
 *  so what someone agreed to is kept as they saw it. */
export const UPDATES_CONSENT =
  "Also send me one note when reports open to me, or when you can cover this place. Nothing else.";

export const SEND_RESULT_NOTE =
  "We send the result once. We keep your email and the rounded block (never the street address), and one click in the email deletes both.";

export interface LeadInput {
  email: string;
  placeSlug: string;
  wantsUpdates: boolean;
}

export type LeadError = "email" | "place";

export const LEAD_ERRORS: Record<LeadError | "save" | "busy", string> = {
  email: "That email address does not look right. Check it and try again.",
  place: "Check an address first, then ask for the result.",
  save: "We could not save that just now. Try again in a minute.",
  busy: "Too many tries from here. Wait a minute and try again.",
};

export function checkLead(body: unknown): { ok: true; value: LeadInput } | { ok: false; error: LeadError } {
  const b = (body ?? {}) as Record<string, unknown>;
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
  if (email.length > 320 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: "email" };
  const p = typeof b.slug === "string" ? parsePlaceSlug(b.slug) : null;
  if (!p) return { ok: false, error: "place" };
  // Only an explicit true opts in; nothing is pre-ticked and nothing is assumed.
  return { ok: true, value: { email, placeSlug: placeSlug(p), wantsUpdates: b.updates === true } };
}
