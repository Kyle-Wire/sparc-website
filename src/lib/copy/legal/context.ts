import { EMAIL_PRIMARY } from "@/lib/brand";
import { LOT_BANDS, REPORT, RUSH, formatPrice, lotSizesEnabled, rushEnabled } from "@/lib/payments";

// The figures the legal pages quote. Every price and day count comes from the
// catalog (src/lib/payments/catalog.ts), so a price change there changes the
// Terms, the purchase agreement and the refund policy in the same deploy.

/** Shown as "Last updated ..." on each legal page. Change it with the text. */
export const LEGAL_UPDATED = "8 December 2026";

/** Field Station after the free year (Kyle, 25 November 2026). Also on /pricing and /field-station. */
export const STORM_AHEAD_YEAR = "$79";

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
