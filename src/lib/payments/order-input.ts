/**
 * The order form, checked on the server. Pure, so it is tested without a
 * database (order-input.test.ts).
 */

import { parsePlaceSlug, placeSlug } from "../place/coords";
import { lotBand, promiseDays, type LotBand } from "./catalog";
import { checkDeadline, todayEastern, type Day } from "./turnaround";

/**
 * What the buyer can tell us about the house (migrations 0010 and 0011). Each
 * is null when not given. They replace the City of Philadelphia assessor's
 * record, whose terms forbid commercial use (Climate Home Inspection D53), and
 * they are printed in the report as the buyer's answers, not inspected.
 *
 * first_floor_ft and basement_finished (0011) narrow the repair-cost range in
 * the report's costs section (Climate Home Inspection D56): the first-floor
 * height in whole feet above the ground outside, read there as plus or minus
 * half a foot. basement_finished is null when there is no basement.
 */
export interface HouseFacts {
  basement: "full" | "partial" | "none" | null;
  central_air: boolean | null;
  year_built: number | null;
  storeys: number | null;
  first_floor_ft: number | null;
  basement_finished: "finished" | "unfinished" | null;
}

export const BASEMENT_CHOICES = ["full", "partial", "none"] as const;
export const FINISHED_CHOICES = ["finished", "unfinished"] as const;
export const EARLIEST_YEAR = 1700;
export const MAX_STOREYS = 6;
/** The first-floor heights the form offers, in whole feet above the ground outside. */
export const MAX_FIRST_FLOOR_FT = 8;

export function checkHouseFacts(form: FormData, thisYear: number = new Date().getFullYear()): HouseFacts | "invalid" {
  const basement = clean(form.get("basement"));
  const air = clean(form.get("central_air"));
  const year = clean(form.get("year_built"));
  const storeys = clean(form.get("storeys"));
  const ffh = clean(form.get("first_floor_ft"));
  const finished = clean(form.get("basement_finished"));
  if (basement && !(BASEMENT_CHOICES as readonly string[]).includes(basement)) return "invalid";
  if (air && air !== "yes" && air !== "no") return "invalid";
  let y: number | null = null;
  if (year) {
    if (!/^\d{4}$/.test(year)) return "invalid";
    y = Number(year);
    if (y < EARLIEST_YEAR || y > thisYear + 1) return "invalid";
  }
  let n: number | null = null;
  if (storeys) {
    if (!/^\d$/.test(storeys)) return "invalid";
    n = Number(storeys);
    if (n < 1 || n > MAX_STOREYS) return "invalid";
  }
  let f: number | null = null;
  if (ffh) {
    if (!/^\d$/.test(ffh)) return "invalid";
    f = Number(ffh);
    if (f > MAX_FIRST_FLOOR_FT) return "invalid";
  }
  if (finished && !(FINISHED_CHOICES as readonly string[]).includes(finished)) return "invalid";
  return {
    basement: (basement || null) as HouseFacts["basement"],
    central_air: air === "yes" ? true : air === "no" ? false : null,
    year_built: y,
    storeys: n,
    first_floor_ft: f,
    // "Finished" means nothing for a house the buyer says has no basement.
    basement_finished: basement === "none" ? null : ((finished || null) as HouseFacts["basement_finished"]),
  };
}

/** The report's language (migration 0021): "es" is the English report plus its Spanish translation. */
export const REPORT_LANGUAGES = ["en", "es"] as const;
export type ReportLanguage = (typeof REPORT_LANGUAGES)[number];

/** Where the Spanish PDF sits: beside the English one, "<user>/<order>.pdf" -> "<user>/<order>.es.pdf". */
export function spanishPath(englishPath: string): string {
  return englishPath.replace(/\.pdf$/i, "") + ".es.pdf";
}

export interface OrderInput {
  address: string;
  note: string | null;
  placeSlug: string | null;
  agreed: boolean;
  /** The buyer's inspection deadline, if they gave one. */
  inspectionDeadline: Day | null;
  /** True when the deadline comes before our promise and the buyer said they understand. */
  deadlineAcknowledged: boolean;
  /** The buyer's answers about the house, each null when left blank. */
  houseFacts: HouseFacts;
  /** English, or English plus Spanish. English when the form leaves it out. */
  reportLanguage: ReportLanguage;
  /** The buyer asked for rush (RUSH in catalog.ts). */
  rush: boolean;
  /** The lot's size band (LOT_BANDS in catalog.ts). "standard" when the form leaves it out. */
  lotBand: LotBand;
}

export type OrderCheck = { ok: true; value: OrderInput } | { ok: false; error: string };

const clean = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]+/g, " ").trim() : "");

/**
 * `rushOffered` is whether rush can be chosen right now (switched on and a
 * rush place free this week). A rush asked for when it is not offered is
 * refused rather than quietly turned into a standard order, so the buyer
 * never saves a card under a promise they did not choose.
 */
export function checkOrder(form: FormData, today: Day = todayEastern(), rushOffered = false, lotsOffered = false): OrderCheck {
  const address = clean(form.get("address")).replace(/\s+/g, " ");
  const note = clean(form.get("note"));
  const place = clean(form.get("place"));
  const agreed = form.get("agree") === "yes";
  const deadline = clean(form.get("deadline"));
  const deadlineAck = form.get("deadline_ack") === "yes";
  const language = clean(form.get("language")) || "en";
  const rush = form.get("speed") === "rush";
  const lot = clean(form.get("lot")) || "standard";

  if (address.length < 5) return { ok: false, error: "address" };
  if (address.length > 300) return { ok: false, error: "address" };
  if (!/\d/.test(address)) return { ok: false, error: "address" }; // a street address has a number
  if (note.length > 2000) return { ok: false, error: "note" };
  if (!agreed) return { ok: false, error: "agree" };
  if (!(REPORT_LANGUAGES as readonly string[]).includes(language)) return { ok: false, error: "language" };
  if (rush && !rushOffered) return { ok: false, error: "rush_unavailable" };
  // Lot size (D85). Over 100 acres is not sold; 2 to 100 acres only once its
  // Stripe Prices are set. Refused, never quietly priced as a normal lot.
  if (!lotBand(lot)) return { ok: false, error: "lot" };
  if (lot === "too_large") return { ok: false, error: "lot_too_large" };
  if (lot !== "standard" && !lotsOffered) return { ok: false, error: "lot_unavailable" };

  // The inspection deadline is optional. When it comes before the promise,
  // the buyer must say they understand before a card is saved: we would
  // rather lose the order than have it arrive after the moment it was for.
  const d = checkDeadline(deadline, today, promiseDays(rush));
  if (d.kind === "invalid") return { ok: false, error: "deadline_invalid" };
  if (d.kind === "past") return { ok: false, error: "deadline_past" };
  if (d.kind === "tight" && !deadlineAck) return { ok: false, error: "deadline" };

  const facts = checkHouseFacts(form, Number(today.slice(0, 4)));
  if (facts === "invalid") return { ok: false, error: "house_facts" };

  const p = place ? parsePlaceSlug(place) : null;
  return {
    ok: true,
    value: {
      address,
      note: note || null,
      placeSlug: p ? placeSlug(p) : null,
      agreed,
      inspectionDeadline: d.kind === "none" ? null : deadline,
      deadlineAcknowledged: d.kind === "tight" && deadlineAck,
      houseFacts: facts,
      reportLanguage: language as ReportLanguage,
      rush,
      lotBand: lot as LotBand,
    },
  };
}

export const ORDER_ERRORS: Record<string, string> = {
  address: "Please give the property's street address, with its number, city and state.",
  note: "The note is too long. Keep it under 2,000 characters.",
  agree: "Please tick the box to say you have read what the report is and is not.",
  deadline:
    "Your inspection deadline comes before the date we promise. Tick the box under it if you want to order anyway, or write to us first. Nothing was charged.",
  deadline_invalid: "That inspection deadline is not a date we can read. Leave it blank if you are not sure. Nothing was charged.",
  house_facts:
    "One of the answers about the house is not one we can read. Leave any you are not sure of blank. Nothing was charged.",
  language: "Please pick English, or English and Spanish, for the report. Nothing was charged.",
  deadline_past: "That inspection deadline has already passed. Leave it blank if your inspection period is over. Nothing was charged.",
  lot: "Please say how big the lot is. Nothing was charged.",
  lot_too_large:
    "We do not offer reports for lots over 100 acres yet: one flood model cannot cover all the land that drains onto a lot that size. Nothing was charged. Write to us and we will tell you what we can do.",
  lot_unavailable:
    "Reports for lots over 2 acres are not open yet. Nothing was charged. Write to us and we will tell you when they are.",
  rush_unavailable:
    "Rush is not available right now: this week's rush places are taken. Nothing was charged. You can order with the standard promise instead, or write to us.",
  full: "This week filled up while you were filling in the form, so we did not take the order. Nothing was charged. Join the waitlist below and we will invite you in turn.",
  attempts:
    "This account has started several orders today without saving a card, so to protect against card fraud we pause new ones for a day. Nothing was charged. If that was you having trouble with the card page, write to us and we will help.",
  not_covered:
    "We cannot make a good report for that address yet, so we did not take the order. Nothing was charged. The free address check says why.",
  not_residential:
    "We only cover homes right now, and the map shows something other than a home at that address, so we did not take the order. Nothing was charged. If it is a home, or you have a project in mind, check the address and tell us about it there.",
  checkout: "We could not open the checkout. Nothing was charged. Please try again in a minute.",
  unavailable: "Reports are not on sale yet. Nothing was charged.",
  unconfigured: "Checkout is not set up yet. Nothing was charged.",
  invite: "Reports are open by invitation for now, and this account is not on the list. Nothing was charged. Join the waitlist below, or sign in with the email we invited.",
};
