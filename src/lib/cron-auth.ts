import { timingSafeEqual } from "node:crypto";

/**
 * Vercel Cron sends "Authorization: Bearer $CRON_SECRET" (vercel.com/docs/cron-jobs/manage-cron-jobs).
 * No secret set, or a short one, means no cron route runs.
 */
export function cronAuthorised(authorization: string | null, secret: string | undefined = process.env.CRON_SECRET): boolean {
  if (!secret || secret.length < 16) return false;
  const want = Buffer.from(`Bearer ${secret}`);
  const have = Buffer.from(authorization ?? "");
  return want.length === have.length && timingSafeEqual(want, have);
}
