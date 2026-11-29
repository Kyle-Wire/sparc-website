/**
 * The post-report survey: its questions and how an answer is checked.
 * Business/17-reviews-and-consent.md set the four open questions; the two
 * scales (useful 1-5, recommend 0-10) are there so answers can be counted on
 * the /hq dashboard. Every buyer is asked, there is no reward, and a quote is
 * used only with quote_ok and the exact words.
 */

export const CHANGED = [
  { value: "asked", label: "It changed a question I asked (the seller, inspector or insurer)" },
  { value: "decided", label: "It changed a decision I made" },
  { value: "both", label: "Both" },
  { value: "no", label: "No" },
  { value: "not_yet", label: "Not yet" },
] as const;

export const PRICE_BANDS = [
  { value: "under_50", label: "Under $50" },
  { value: "50_99", label: "$50 to $99" },
  { value: "100_149", label: "$100 to $149" },
  { value: "150_249", label: "$150 to $249" },
  { value: "250_plus", label: "$250 or more" },
] as const;

export const USEFUL_LABELS = ["Not at all", "A little", "Somewhat", "Very", "Extremely"] as const;

export type SurveyAnswer = {
  useful: number;
  recommend: number | null;
  changed: string | null;
  price_band: string | null;
  unclear: string | null;
  who_else: string | null;
  anything_else: string | null;
  quote_ok: boolean;
  quote_name: string | null;
  quote_city: string | null;
};

type Get = (name: string) => unknown;

function text(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const t = v.replace(/\r\n/g, "\n").trim();
  return t ? t.slice(0, max) : null;
}

function int(v: unknown, lo: number, hi: number): number | null {
  if (typeof v !== "string" || !/^\d{1,2}$/.test(v)) return null;
  const n = Number(v);
  return n >= lo && n <= hi ? n : null;
}

export function checkSurvey(get: Get): { ok: true; value: SurveyAnswer } | { ok: false; error: string } {
  const useful = int(get("useful"), 1, 5);
  if (useful === null) return { ok: false, error: "useful" };
  const changed = typeof get("changed") === "string" && CHANGED.some((c) => c.value === get("changed")) ? String(get("changed")) : null;
  const price = typeof get("price_band") === "string" && PRICE_BANDS.some((c) => c.value === get("price_band")) ? String(get("price_band")) : null;
  const quoteOk = get("quote_ok") === "yes";
  const quoteName = quoteOk ? text(get("quote_name"), 60) : null;
  const quoteCity = quoteOk ? text(get("quote_city"), 80) : null;
  if (quoteOk && (!quoteName || !quoteCity)) return { ok: false, error: "quote" };
  return {
    ok: true,
    value: {
      useful,
      recommend: int(get("recommend"), 0, 10),
      changed,
      price_band: price,
      unclear: text(get("unclear"), 2000),
      who_else: text(get("who_else"), 1000),
      anything_else: text(get("anything_else"), 2000),
      quote_ok: quoteOk,
      quote_name: quoteName,
      quote_city: quoteCity,
    },
  };
}
