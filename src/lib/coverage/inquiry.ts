// The homes-only check's inquiry form (Kyle, 30 Nov 2026: "sorry, we only
// support residential properties at this moment, inquire for more info").
// A school, campus or firm that checks an address is a future customer, so
// "not a home" ends in a short note to us, not a dead end. Pure.

import { parsePlaceSlug, placeSlug } from "../place/coords";

export type InquiryKind = "project" | "home";

export const INQUIRY_KINDS: Record<InquiryKind, string> = {
  project: "I have a project for a campus, building or site",
  home: "This is a home; the map is wrong",
};

export const INQUIRY_NOTE =
  "We read every note and write back from a person. We keep what you send and the rounded block (never the street address) only to answer you, and delete it on request.";

export interface InquiryInput {
  kind: InquiryKind;
  email: string;
  name: string | null;
  organization: string | null;
  message: string;
  placeSlug: string | null;
  /** The OpenStreetMap tag the check found, e.g. "amenity=university". */
  useTag: string | null;
}

export type InquiryError = "email" | "message" | "kind";

export const INQUIRY_ERRORS: Record<InquiryError | "save" | "busy", string> = {
  email: "That email address does not look right. Check it and try again.",
  message: "Tell us a little about it, in under 2,000 characters.",
  kind: "Pick what this is about.",
  save: "We could not send that just now. Try again in a minute, or write to hello@sparclabs.co.",
  busy: "Too many tries from here. Wait a minute and try again.",
};

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\0\r]/g, "").trim().slice(0, max) : "");

export function checkInquiry(body: unknown): { ok: true; value: InquiryInput } | { ok: false; error: InquiryError } {
  const b = (body ?? {}) as Record<string, unknown>;
  const kind = b.kind === "project" || b.kind === "home" ? b.kind : null;
  if (!kind) return { ok: false, error: "kind" };
  const email = clean(b.email, 400).toLowerCase();
  if (email.length > 320 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: "email" };
  const message = clean(b.message, 4000);
  if (message.length < 2 || message.length > 2000) return { ok: false, error: "message" };
  const p = typeof b.slug === "string" ? parsePlaceSlug(b.slug) : null;
  const tag = clean(b.useTag, 80);
  return {
    ok: true,
    value: {
      kind,
      email,
      name: clean(b.name, 200).replace(/\n/g, " ") || null,
      organization: clean(b.organization, 200).replace(/\n/g, " ") || null,
      message,
      placeSlug: p ? placeSlug(p) : null,
      useTag: /^[a-z_:]+=[a-z0-9_;: -]+$/i.test(tag) ? tag : null,
    },
  };
}
