/**
 * The partner program's rules (migration 0016, docs/partners.md). Pure, so
 * they are tested without a database (rules.test.ts).
 *
 * The one rule everything else follows: we pay partners nothing, in money or
 * in kind, and a partner's link changes nothing about a buyer's price or
 * report. RESPA (12 CFR 1024.14) bans any "thing of value" for referring
 * settlement-service business, inspections included; Pennsylvania makes a home
 * inspector's referral fee to an agent an unfair trade practice (68 Pa.C.S.
 * § 7505). Our legal research (project files legal/08, question 7) found the
 * safe structure is to pay nothing. The attorney still reviews the program.
 */

export const PARTNER_COOKIE = "sparc_ref";
/** How long a partner's link is remembered in the buyer's browser: 60 days. */
export const PARTNER_COOKIE_DAYS = 60;
export const PARTNER_COOKIE_MAX_AGE = PARTNER_COOKIE_DAYS * 24 * 60 * 60;

export const PARTNER_KINDS = ["agent", "inspector", "lender", "insurance", "community", "other"] as const;
export type PartnerKind = (typeof PARTNER_KINDS)[number];

export const KIND_LABELS: Record<PartnerKind, string> = {
  agent: "Real estate agent",
  inspector: "Home inspector",
  lender: "Mortgage broker or loan officer",
  insurance: "Insurance agent",
  community: "Community or housing group",
  other: "Something else",
};

/** Code shape, the same as the database check: 4 to 16 lower-case letters and digits. */
export const CODE_RE = /^[a-z0-9]{4,16}$/;

/** A code from a URL or a cookie, cleaned; null when it cannot be a code. */
export function cleanCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const c = raw.trim().toLowerCase();
  return CODE_RE.test(c) ? c : null;
}

// No 0/o, 1/l/i, so a code read aloud or off a flyer is typed right.
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

/**
 * A code for a new partner: the first letters of their name, then four
 * random characters, e.g. "jsmith" -> "jsmi7k2q". Short enough to say out loud.
 */
export function makeCode(name: string, random: () => number = Math.random): string {
  const stem = name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z]/g, "")
    .replace(/[ilo]/g, "")
    .slice(0, 4);
  let tail = "";
  while (tail.length < 4) tail += ALPHABET[Math.floor(random() * ALPHABET.length)];
  const code = (stem + tail).slice(0, 16);
  return code.length >= 4 ? code : code.padEnd(4, "x");
}

/**
 * The partner pledge, ticked on the application. Bump the version when a line
 * changes; the row keeps the version the partner saw.
 */
export const PLEDGE_VERSION = "2026-11-30";
export const PLEDGE: readonly string[] = [
  "Findings are the same for everyone. I will never ask SPARC Labs to change, soften or hold back a finding, and I understand it would refuse.",
  "My clients choose freely. I will tell them they are free to order a report or not.",
  "Reports stay with my clients. I will not see one unless the client shares it with me themselves.",
  "I will describe it as what it is: a screening of the block, not a home inspection, an appraisal or an insurance quote.",
  "No payment, gift, credit or favour changes hands for sending clients, in either direction.",
];

/** What a partner can and cannot see, in the words the pages use. */
export const PARTNER_SEES = [
  "how many people opened your link, by day",
  "how many reports were delivered through it, as a count",
  "for a client who ticks the box: their first name and the day their report is ready",
] as const;
export const PARTNER_NEVER_SEES = [
  "a client's address, full name, email or phone",
  "any finding, map or number from a client's report",
  "who ordered, who cancelled, or who asked for a refund",
] as const;

export interface PartnerApplication {
  kind: PartnerKind;
  name: string;
  email: string;
  organization: string | null;
  licence: string | null;
  area: string | null;
  phone: string | null;
  note: string | null;
  showName: boolean;
}

export const APPLY_ERRORS: Record<string, string> = {
  name: "Add your name.",
  email: "That email address does not look right.",
  kind: "Choose what you do.",
  phone: "That phone number does not look right. Digits, spaces, + ( ) . and - only.",
  pledge: "Tick the pledge to apply. It is the whole deal: we pay nothing, and findings never change.",
  rate: "Too many tries from here. Wait a minute and try again.",
  duplicate: "That email already has an application or a partner link. Write to us if you need it changed.",
  save: "We could not save that. Try again, or write to us.",
  origin: "That form came from somewhere else.",
};

const NO_CTRL = (s: string) => s.replace(/[\r\n\t\0]+/g, " ").trim();
const field = (form: FormData, k: string, max: number): string | null => {
  const v = form.get(k);
  if (typeof v !== "string") return null;
  const c = NO_CTRL(v).slice(0, max);
  return c.length ? c : null;
};

/** Check the /partners form. Pure. */
export function checkApplication(form: FormData): { ok: true; value: PartnerApplication } | { ok: false; error: keyof typeof APPLY_ERRORS } {
  const name = field(form, "name", 120);
  if (!name || name.length < 2) return { ok: false, error: "name" };
  const email = (field(form, "email", 320) ?? "").toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: "email" };
  const kind = field(form, "kind", 20);
  if (!kind || !(PARTNER_KINDS as readonly string[]).includes(kind)) return { ok: false, error: "kind" };
  const phone = field(form, "phone", 24);
  if (phone && !/^[0-9+() .-]{7,24}$/.test(phone)) return { ok: false, error: "phone" };
  if (form.get("pledge") !== "yes") return { ok: false, error: "pledge" };
  // Long free-text fields: a note can have line breaks.
  const rawNote = form.get("note");
  const note = typeof rawNote === "string" ? rawNote.replace(/\0/g, "").trim().slice(0, 2000) || null : null;
  return {
    ok: true,
    value: {
      kind: kind as PartnerKind,
      name,
      email,
      organization: field(form, "organization", 160),
      licence: field(form, "licence", 80),
      area: field(form, "area", 160),
      phone,
      note,
      showName: form.get("show_name") === "yes",
    },
  };
}

/** A partner as the order page may show them: a name only if they asked. */
export interface ReferringPartner {
  id: string;
  /** "Jane Smith, Smith Realty" when show_name is on, else null. */
  shownAs: string | null;
}

export function shownAs(p: { name: string; organization: string | null; show_name: boolean }): string | null {
  if (!p.show_name) return null;
  return p.organization ? `${p.name}, ${p.organization}` : p.name;
}

/** The public pages a partner link may land on; anything else lands on the free address check. */
export const LANDINGS = ["/check", "/", "/map", "/report/sample", "/example", "/pricing", "/report/buy", "/storm-ahead"] as const;

export function landingTarget(next?: string | null): string {
  return next && (LANDINGS as readonly string[]).includes(next) ? next : "/check";
}

/** The landing URL a live partner link sends to, with the tags the funnel counts read. */
export function landingPath(code: string, next?: string | null): string {
  const q = new URLSearchParams({ utm_source: "partner", utm_medium: "referral", utm_campaign: code });
  return `${landingTarget(next)}?${q.toString()}`;
}

/** Visits per day for the last n days, oldest first, with zeros filled in. Pure. */
export function visitSeries(rows: { day: string; visits: number }[], today: string, n = 30): { day: string; visits: number }[] {
  const by = new Map(rows.map((r) => [r.day, r.visits]));
  const out: { day: string; visits: number }[] = [];
  const t = new Date(`${today}T12:00:00Z`);
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(t.getTime() - i * 86_400_000).toISOString().slice(0, 10);
    out.push({ day: d, visits: by.get(d) ?? 0 });
  }
  return out;
}

/** The first name a partner may see for a client who agreed: one word, at most 40 characters. */
export function firstName(displayName: string | null | undefined, fullName: string | null | undefined): string {
  const src = (displayName || fullName || "").trim();
  const w = src.split(/\s+/)[0] ?? "";
  return w ? w.slice(0, 40) : "A client";
}
