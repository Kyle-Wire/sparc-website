// SPARC Labs · brand constants. Single source of truth — every page reads from here.

export const BRAND_LONG = "Spatial Research";
export const BRAND_SHORT = "SPARC";
export const COMPANY = "SPARC Labs";
// "Spatial Research" is what the SPARC acronym expands to, not a company name.
// The company is SPARC Labs; the legal entity is SPARC Labs LLC.
export const COMPANY_LONG = "SPARC Labs";
export const COMPANY_LEGAL = "SPARC Labs LLC";

export const DOMAIN = "sparclabs.co";
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? `https://${DOMAIN}`;

export const EMAIL_PRIMARY = `hello@${DOMAIN}`;

// City and state only. The street address was a private residence; a public site
// should not publish it. If a mailing address is needed for contracting, use a
// registered-agent or PO box address rather than reinstating a home address.
export const OFFICE_CITY = "Philadelphia";
export const OFFICE_STATE = "PA";
export const OFFICE_FULL = `${OFFICE_CITY} · ${OFFICE_STATE}`;

export const VERSION = "v1.0.0";
// SPARC Labs LLC was formed in Philadelphia on 11 June 2025, the date of its SAM
// registration (Kyle, 3 Dec 2026). It replaced an unconfirmed 2024.
export const FOUNDED_DATE = "2025-06-11";
export const FOUNDED_YEAR = 2025;
export const COPYRIGHT_YEAR = 2026;

export const TAGLINE_SHORT = `${BRAND_LONG} · ${VERSION}`;

// TAGLINE_LONG feeds page metadata, so whatever it says appears on every page of
// the site and in every link preview. It previously read "A neural model with
// built-in causal inference". Do not reinstate that, or any description of the
// pipeline as a neural or meta-learned model: the SharedTrunk + CityHead stacker
// never ran. It raised an UnboundLocalError before its first epoch and the
// pipeline silently fell back to a weighted average of the base models, which is
// what produced every figure of record. See sparc-resilience
// docs/results/reconciliation.md and the README's retraction notice.
//
// Changed 2026-11-17 with the site's new direction (docs/design/
// site-redesign-brief.md). The line states only what the site does today: it
// looks up public records for a US address, free. The flood and heat models
// are not on the site yet, so the line does not mention them as available.
export const SITE_TITLE = "Environmental screening for home buyers";

// 30 Nov 2026: the old line said only the free records, from before the models
// were on the site. It now says both halves, as the landing page does.
// 2 Dec 2026 (legal draft, for a lawyer's review: legal/13-site-review-and-notices.md):
// what the service is not, said once in every page footer.
export const FOOT_NOTICE =
  "SPARC Labs LLC gives environmental screening from models and public data. It is not a home inspection, " +
  "an engineering, geology or surveying service, an appraisal, insurance advice or a design, and it does not replace any of them.";

export const TAGLINE_LONG =
  `Environmental screening for home buyers. Look up what's on record for any ` +
  `US block, free, then get our flood, heat, wind and ground models' read on one house.`;
