import { EMAIL_PRIMARY } from "@/lib/brand";
import { LOT_BANDS, REPORT, RUSH, formatPrice, lotSizesEnabled, rushEnabled } from "@/lib/payments";

// The figures the legal pages quote. Every price and day count comes from the
// catalog (src/lib/payments/catalog.ts), so a price change there changes the
// Terms, the purchase agreement and the refund policy in the same deploy.

/** Shown as "Last updated ..." on each legal page. Change it with the text. */
export const LEGAL_UPDATED = "9 December 2026";

/**
 * Field Station's price (Kyle, 9 December 2026; was free for a year then $79 a year): the first
 * FIELD_STATION_FREE_MONTHS free with a report, then $10 a month, or $96 a year (20% off). Also on /pricing and
 * /field-station (src/lib/copy/hub.ts).
 */
export const FIELD_STATION_MONTH = "$10";
export const FIELD_STATION_YEAR = "$96";
export const FIELD_STATION_FREE_MONTHS = 3;
/** @deprecated old name, kept so imports keep working: the yearly price. */
export const STORM_AHEAD_YEAR = FIELD_STATION_YEAR;

export interface LegalContext {
  price: string;
  days: number;
  email: string;
  rush: { fee: string; days: number } | null;
  /** "2 to 20 acres, $100 more; 20 to 100 acres, $300 more", or null when lot fees are off. */
  lots: string | null;
}

export function legalContext(env: Record<string, string | undefined> = process.env): LegalContext {
  return {
    price: formatPrice(REPORT.priceCents),
    days: REPORT.deliveryDays,
    email: EMAIL_PRIMARY,
    rush: rushEnabled(env) ? { fee: formatPrice(RUSH.priceCents), days: RUSH.workingDays } : null,
    lots: lotSizesEnabled(env)
      ? LOT_BANDS.filter((b) => b.feeCents)
          .map((b) => `${b.label.toLowerCase()}, ${formatPrice(b.feeCents!)} more`)
          .join("; ")
      : null,
  };
}
