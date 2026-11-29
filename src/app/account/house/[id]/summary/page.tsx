import type { Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { currentUser, houseBundle, ownOrder, ownProfile } from "@/lib/house/server";
import { greetingName } from "@/lib/house/profile";
import { ownShares } from "@/lib/share/server";
import { audienceLabel, shareDay, shareGreeting, shareState } from "@/lib/share/shares";
import { ShareSummary } from "@/components/share/ShareSummary";
import "@/components/share/share.css";

export const dynamic = "force-dynamic";

// The one-page summary for the buyer: their own copy to print, or with
// ?s=<share id> exactly what that link shows (not counted as a visit).
export default async function SummaryPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ s?: string }> }) {
  const { id } = await params;
  const { s } = await searchParams;
  const own = await ownOrder(id);
  if (!own || own.order.status !== "delivered") notFound();
  const { order, userId } = own;
  const [house, profile, { user }] = await Promise.all([houseBundle(userId, id), ownProfile(), currentUser()]);
  const name = greetingName(profile, (user?.user_metadata?.full_name as string | undefined) ?? null);
  const delivered = order.delivered_at ? shareDay(order.delivered_at) : null;
  const back = (
    <>
      <Link href={`/account/house/${id}/share` as Route}>← Back to sharing</Link>
    </>
  );

  if (s) {
    const row = (await ownShares(id)).find((r) => r.id === s);
    if (!row) notFound();
    const live = shareState(row) === "live";
    return (
      <ShareSummary
        house={house}
        greeting={shareGreeting(name, row.recipient)}
        note={row.note}
        noteFrom={name}
        title={row.show_house ? order.address : "Their house"}
        delivered={delivered}
        audience={row.audience}
        fullHref={row.allow_full ? `/api/reports/${id}/download` : null}
        until={`Shared by ${name ?? "the owner"} · works until ${shareDay(row.expires_at)}, unless they turn it off`}
        banner={
          <>
            {back} · Preview: this is what {row.recipient ?? audienceLabel(row.audience).toLowerCase()} sees{live ? "" : " (this link no longer works)"}.
          </>
        }
      />
    );
  }
  return (
    <ShareSummary
      house={house}
      greeting={name ? `${name}’s house, on one page.` : "Your house, on one page."}
      note={null}
      noteFrom={null}
      title={order.address}
      delivered={delivered}
      audience="other"
      fullHref={`/api/reports/${id}/download`}
      until={null}
      banner={<>{back} · Your own copy. It names the house; print it or save it as a PDF.</>}
    />
  );
}
