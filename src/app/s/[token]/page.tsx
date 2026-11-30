import type { Metadata } from "next";
import { Nav, Footer } from "@/components/shell/Shell";
import { ShareSummary } from "@/components/share/ShareSummary";
import { houseBundle } from "@/lib/house/server";
import { openShare, ownerFirstName } from "@/lib/share/server";
import { shareDay, shareGreeting } from "@/lib/share/shares";
import "@/components/share/share.css";

export const dynamic = "force-dynamic";

// Generic on purpose: a link pasted into a chat app is unfurled by that app's
// servers, so nothing about the house or its owner goes in the metadata.
export const metadata: Metadata = {
  title: "A house report shared with you · SPARC Labs",
  description: "A view-only summary of a SPARC Labs Field Kit report.",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "no-referrer",
};

/**
 * A shared report, opened from a link the buyer made (src/lib/share/).
 * Anyone with the link sees the one-page summary; the full report only if the
 * buyer allowed it. A bad, forged, turned-off or run-out link, or a refunded
 * order, all get the same page, which says nothing about which it was.
 */
export default async function SharedReport({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const s = await openShare(token, { count: true });
  if (!s) {
    return (
      <>
        <Nav />
        <main id="main">
          <section style={{ padding: "64px 0 96px" }}>
            <div className="wrap" style={{ maxWidth: 640 }}>
              <div className="kicker">Shared report</div>
              <h1 style={{ fontSize: "var(--fs-h1)", fontWeight: 800, letterSpacing: "-0.025em", margin: "8px 0 0" }}>
                This link doesn’t open a report.
              </h1>
              <p style={{ color: "var(--ink-2)", lineHeight: 1.6, marginTop: 12 }}>
                It may have run out, or the person who shared it may have turned it off. Ask them for a new link. Links are made by the
                owner of a report, and they decide how long each one works.
              </p>
            </div>
          </section>
        </main>
        <Footer />
      </>
    );
  }
  const [house, owner] = await Promise.all([houseBundle(s.user_id, s.order_id), ownerFirstName(s.user_id)]);
  return (
    <>
      <Nav />
      <main id="main">
        <section style={{ padding: "28px 0 72px" }} className="grid-bg">
          <div className="wrap">
            <ShareSummary
              house={house}
              greeting={shareGreeting(owner, s.recipient)}
              note={s.note}
              noteFrom={owner}
              title={s.show_house ? s.address : "Their house"}
              delivered={s.delivered_at ? shareDay(s.delivered_at) : null}
              audience={s.audience}
              fullHref={s.allow_full && s.report_path ? `/s/${token}/report` : null}
              until={`Shared by ${owner ?? "the owner"} · works until ${shareDay(s.expires_at)}, unless they turn it off`}
            />
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
