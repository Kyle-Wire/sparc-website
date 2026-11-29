import type { Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ownOrder, ownProfile } from "@/lib/house/server";
import { ownShares, shareUrl } from "@/lib/share/server";
import { shareSecret } from "@/lib/share/token";
import { MAX_ACTIVE } from "@/lib/share/shares";
import { ShareForm } from "@/components/share/ShareForm";
import { ShareList } from "@/components/share/ShareList";
import "@/components/house/house.css";
import "@/components/share/share.css";

export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  off: "Sharing isn’t switched on yet. Nothing was made; we’re on it.",
  busy: "Too many links in a short time. Please try again in a minute.",
  too_many: `This house already has ${MAX_ACTIVE} links that work. Turn one off to make another.`,
  not_delivered: "Links can be made once the report is ready.",
  "off-failed": "That link was already off.",
};

// Share a delivered report: make view-only links, send them, turn them off.
export default async function SharePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ made?: string; off?: string; error?: string }> }) {
  const { id } = await params;
  const { made, off, error } = await searchParams;
  const own = await ownOrder(id);
  if (!own) notFound();
  const { order } = own;
  if (order.status !== "delivered") notFound();
  const [rows, profile] = await Promise.all([ownShares(id), ownProfile()]);
  const ready = !!shareSecret();
  const items = rows.map((row) => ({
    row,
    url: shareUrl(row.id),
    previewHref: `/account/house/${id}/summary?s=${row.id}`,
    offAction: `/api/reports/${id}/shares/${row.id}/off`,
  }));

  return (
    <div className="hx">
      <div>
        <Link href={`/account/house/${id}` as Route} className="mono" style={{ fontSize: 12, color: "var(--muted)" }}>
          ← {order.address}
        </Link>
        <h2 style={{ fontSize: 30, fontWeight: 800, letterSpacing: "-0.02em", margin: "6px 0 0" }}>Share your report</h2>
        <p style={{ color: "var(--ink-2)", marginTop: 8, maxWidth: "64ch", lineHeight: 1.6 }}>
          Send a view-only link to your partner, your agent or your insurer. They don’t need an account. Each link opens a one-page summary,
          and the full report only if you say so. You choose how long it works, and you can turn it off at any time.
        </p>
      </div>
      {error && (
        <p className="journey-error" role="alert">{ERRORS[error] ?? "The link wasn’t made. Please try again in a minute."}</p>
      )}
      {off && <p className="order-done" role="status">Turned off. Anyone opening that link now sees that it no longer works.</p>}
      <div className="sh-grid">
        <div className="hx-card">
          <div className="kicker">Make a link</div>
          {ready ? (
            <ShareForm action={`/api/reports/${id}/shares`} showHouseDefault={profile.share_marks_house} />
          ) : (
            <p style={{ marginTop: 10 }}>{ERRORS.off}</p>
          )}
        </div>
        <div className="hx-card">
          <div className="kicker">Your links</div>
          {items.length ? (
            <ShareList items={items} address={order.address} highlight={made ?? null} />
          ) : (
            <p style={{ marginTop: 10 }}>No links yet. The one you make shows up here, ready to copy, email or text.</p>
          )}
          <p style={{ fontSize: 13, color: "var(--muted)", marginTop: 14 }}>
            <Link href={`/account/house/${id}/summary` as Route}>Your own one-page summary</Link>, to print or save as a PDF.
          </p>
        </div>
      </div>
    </div>
  );
}
