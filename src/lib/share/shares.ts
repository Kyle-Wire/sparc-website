/**
 * Sharing a house report (thread "Make reports easy to share", 29 Nov 2026;
 * Kyle approved: view-only links a buyer can turn off, plus a one-page summary
 * for people who won't read the full report).
 *
 * What a link carries is chosen by the buyer when they make it:
 *   - who it is for (only to word the page; never sent anywhere),
 *   - whether it shows which house it is (street address, and the house marked
 *     on any picture). Off by default unless the buyer's profile says otherwise,
 *   - whether the full report can be downloaded. The full report names the
 *     house, so this needs the first,
 *   - how long it works.
 * The one-page summary is always there. Nothing on a shared page can change
 * anything: no lab, no plan, no account.
 *
 * Pure, so it is tested (share.test.ts).
 */

export type Audience = "partner" | "agent" | "insurer" | "contractor" | "family" | "other";

export const AUDIENCES: { value: Audience; label: string; them: string }[] = [
  { value: "partner", label: "Spouse or partner", them: "your partner" },
  { value: "family", label: "Family or a friend", them: "family" },
  { value: "agent", label: "Real estate agent", them: "your agent" },
  { value: "insurer", label: "Insurer, lender or broker", them: "your insurer" },
  { value: "contractor", label: "Contractor or inspector", them: "your contractor" },
  { value: "other", label: "Someone else", them: "them" },
];

export const EXPIRY_DAYS = [7, 30, 90, 365] as const;
export type ExpiryDays = (typeof EXPIRY_DAYS)[number];
export const DEFAULT_EXPIRY: ExpiryDays = 30;
/** Links that work at once for one house. Enough for a family and a deal team; a cap on a leak. */
export const MAX_ACTIVE = 20;

export interface ShareInput {
  audience: Audience;
  /** First name or a short label, shown to the buyer in their list and on the page as a greeting. */
  recipient: string | null;
  /** A short note from the buyer, shown at the top of the page. */
  note: string | null;
  showHouse: boolean;
  allowFull: boolean;
  days: ExpiryDays;
}

type FormLike = { get(k: string): FormDataEntryValue | string | null };
const text = (v: unknown, max: number) => {
  if (typeof v !== "string") return null;
  const t = v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  return t ? t.slice(0, max) : null;
};

/** Reads the share form. Anything unknown falls back to the private choice. */
export function parseShareForm(f: FormLike): ShareInput {
  const a = f.get("audience");
  const audience = AUDIENCES.some((x) => x.value === a) ? (a as Audience) : "other";
  const d = Number(f.get("days"));
  const days = (EXPIRY_DAYS as readonly number[]).includes(d) ? (d as ExpiryDays) : DEFAULT_EXPIRY;
  const showHouse = f.get("show_house") === "on";
  return {
    audience,
    recipient: text(f.get("recipient"), 60),
    note: text(f.get("note"), 300),
    showHouse,
    // The full report names the house, so it goes only with a link that shows the house.
    allowFull: showHouse && f.get("allow_full") === "on",
    days,
  };
}

export interface ShareRow {
  id: string;
  order_id: string;
  audience: Audience;
  recipient: string | null;
  note: string | null;
  show_house: boolean;
  allow_full: boolean;
  expires_at: string;
  revoked_at: string | null;
  created_at: string;
  view_count: number;
  last_viewed_at: string | null;
}

export type ShareState = "live" | "expired" | "off";
export function shareState(s: Pick<ShareRow, "expires_at" | "revoked_at">, now = new Date()): ShareState {
  if (s.revoked_at) return "off";
  return new Date(s.expires_at).getTime() <= now.getTime() ? "expired" : "live";
}

const DAY = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "America/New_York" });
export const shareDay = DAY;

export function audienceLabel(a: Audience): string {
  return AUDIENCES.find((x) => x.value === a)?.label ?? "Someone else";
}

/** One line for the buyer's list: who, what it shows, until when, and whether it has been opened. */
export function shareLine(s: ShareRow, now = new Date()): string {
  const st = shareState(s, now);
  const what = s.allow_full ? "summary and full report" : s.show_house ? "summary, house shown" : "summary, house not shown";
  const when = st === "off" ? `turned off ${DAY(s.revoked_at!)}` : st === "expired" ? `ended ${DAY(s.expires_at)}` : `works until ${DAY(s.expires_at)}`;
  const seen = s.view_count
    ? `opened ${s.view_count === 1 ? "once" : `${s.view_count} times`}${s.last_viewed_at ? `, last ${DAY(s.last_viewed_at)}` : ""}`
    : "not opened yet";
  return `${what} · ${when} · ${seen}`;
}

/** The greeting at the top of a shared page. Uses only what the buyer typed. */
export function shareGreeting(owner: string | null, recipient: string | null): string {
  const who = owner ?? "The owner";
  return recipient ? `${recipient}, ${who} shared this house with you.` : `${who} shared this house with you.`;
}

/** Ready-to-send words for email or a text, in the buyer's voice. No address unless the link shows it. */
export function shareMessage(url: string, opts: { recipient: string | null; address: string | null; allowFull: boolean }): {
  subject: string;
  body: string;
} {
  const hi = opts.recipient ? `Hi ${opts.recipient},\n\n` : "";
  const house = opts.address ? `the house at ${opts.address}` : "the house";
  const what = opts.allowFull
    ? "There is a one-page summary, and the full report if you want every detail."
    : "It is a one-page summary of flood, heat, ground, wind and wildfire.";
  return {
    subject: opts.address ? `Weather and hazard report for ${opts.address}` : "Weather and hazard report for the house",
    body: `${hi}Here is the SPARC Labs Field Kit report on ${house}. ${what}\n\n${url}\n\nThe link is view-only and I can turn it off at any time.`,
  };
}

export function mailtoHref(to: string, m: { subject: string; body: string }): string {
  return `mailto:${to}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body)}`;
}
export function smsHref(m: { body: string }): string {
  return `sms:?&body=${encodeURIComponent(m.body)}`;
}
