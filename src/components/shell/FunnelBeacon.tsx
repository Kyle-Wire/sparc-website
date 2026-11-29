"use client";

// Counts one page view per page the visitor opens, for the funnel at /hq.
// No cookie and nothing in browser storage: it sends the path (the server
// drops the query), the referring page on the first view only, and
// utm_source if the link had one. Skipped when the browser asks not to be
// tracked (Global Privacy Control or Do Not Track) and under automation.
// See docs/analytics.md and /privacy.

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

export function FunnelBeacon() {
  const pathname = usePathname();
  const first = useRef(true);

  useEffect(() => {
    if (!pathname) return;
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean; webdriver?: boolean };
    if (nav.globalPrivacyControl || nav.doNotTrack === "1" || nav.webdriver) return;
    const utm = new URLSearchParams(window.location.search).get("utm_source");
    const body = JSON.stringify({ path: pathname, ref: first.current ? document.referrer : "", utm });
    first.current = false;
    fetch("/api/funnel", { method: "POST", body, keepalive: true, credentials: "omit", headers: { "Content-Type": "text/plain" } }).catch(() => {});
  }, [pathname]);

  return null;
}
