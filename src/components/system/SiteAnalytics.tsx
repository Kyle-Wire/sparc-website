"use client";

import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { redactShareUrl } from "@/lib/share/redact";

/**
 * Vercel's page analytics, with share-link tokens taken out of every URL
 * before it leaves the browser: /s/<token> is counted as /s/[link], so a
 * working link never sits in an analytics dashboard.
 */
export function SiteAnalytics() {
  return (
    <>
      <Analytics beforeSend={(e) => ({ ...e, url: redactShareUrl(e.url) })} />
      <SpeedInsights beforeSend={(e) => ({ ...e, url: redactShareUrl(e.url) })} />
    </>
  );
}
