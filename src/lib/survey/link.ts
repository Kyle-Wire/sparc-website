// Server only: reads the signing secret.
import { SITE_URL } from "@/lib/brand";
import { surveyToken, surveyTokenOk } from "./token";

function secret(): string | null {
  return process.env.SURVEY_LINK_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || null;
}

/**
 * The link to the post-report survey for one order: /report/survey/<order>?t=<token>.
 * Null when the server has no secret (then emails ask for a reply instead).
 * Used by the 7-day feedback email and any later email that asks for it.
 */
export function surveyUrl(orderId: string, site: string = SITE_URL): string | null {
  const s = secret();
  if (!s) return null;
  return `${site}/report/survey/${orderId}?t=${surveyToken(s, orderId)}`;
}

export function surveyLinkValid(orderId: string, token: unknown): boolean {
  const s = secret();
  return Boolean(s) && surveyTokenOk(s as string, orderId, token);
}
