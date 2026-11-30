import type { Metadata } from "next";
import Link from "next/link";
import { createSupabaseServerClient, createSupabaseAdminClient } from "@/lib/supabase/server";
import { firstName, type PartnerKind } from "@/lib/partners/rules";
import { PartnerDashboard } from "@/components/partners/PartnerDashboard";
import "@/styles/partners.css";

export const metadata: Metadata = { title: "Your partner link", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// A partner's own page (migration 0016, docs/partners.md). Found by the
// signed-in account's email; the first visit ties the partner row to the
// account. Shows only what /partners promises: the link, and, for clients who
// ticked the box (and have not turned it off), a first name and the day their
// report was ready. No counts or charts (legal/research2 C2, P3). Visits are
// still counted for Kyle's own stats (scripts/partners.ts), never shown here.

interface PartnerRow {
  id: string;
  code: string | null;
  status: string;
  kind: PartnerKind;
  name: string;
  organization: string | null;
  show_name: boolean;
  user_id: string | null;
}

export default async function PartnerAccountPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || !user.email) return null;

  let partner: PartnerRow | null = null;
  let ready: { name: string; at: string }[] = [];
  try {
    const admin = createSupabaseAdminClient();
    const { data } = await admin
      .from("partners")
      .select("id, code, status, kind, name, organization, show_name, user_id")
      .eq("email", user.email.toLowerCase())
      .in("status", ["applied", "active", "paused"])
      .maybeSingle<PartnerRow>();
    partner = data ?? null;
    if (partner && partner.user_id !== user.id && partner.user_id === null && user.email_confirmed_at) {
      await admin.from("partners").update({ user_id: user.id, updated_at: new Date().toISOString() }).eq("id", partner.id);
    }
    if (partner && partner.status !== "applied") {
      const r = await admin
        .from("report_orders")
        .select("delivered_at, user_id")
        .eq("partner_id", partner.id)
        .eq("share_status_with_partner", true)
        .eq("status", "delivered")
        .order("delivered_at", { ascending: false })
        .limit(50);
      const rows = ((r.data ?? []) as { delivered_at: string | null; user_id: string }[]).filter((x) => !!x.delivered_at);
      const ids = [...new Set(rows.map((x) => x.user_id))];
      const names = new Map<string, string>();
      if (ids.length) {
        const { data: profs } = await admin.from("profiles").select("id, display_name, full_name").in("id", ids);
        for (const p of (profs ?? []) as { id: string; display_name: string | null; full_name: string | null }[]) {
          names.set(p.id, firstName(p.display_name, p.full_name));
        }
      }
      ready = rows.map((x) => ({ name: names.get(x.user_id) ?? "A client", at: x.delivered_at as string }));
    }
  } catch {
    partner = null;
  }

  if (!partner) {
    return (
      <div className="card" style={{ padding: 24 }}>
        <div className="kicker">partner link</div>
        <h2 style={{ margin: "8px 0 8px" }}>No partnership on this account</h2>
        <p style={{ margin: 0, lineHeight: 1.6 }}>
          Agents, inspectors, lenders and insurance agents can apply for a link of their own.{" "}
          <Link href="/partners">How the partner program works →</Link>
        </p>
      </div>
    );
  }

  if (partner.status === "applied") {
    return (
      <div className="card" style={{ padding: 24 }}>
        <div className="kicker">partner link · under review</div>
        <h2 style={{ margin: "8px 0 8px" }}>Thanks, {partner.name}. A person is reading your application.</h2>
        <p style={{ margin: 0, lineHeight: 1.6 }}>Your link appears here once it is approved, and we will write to you.</p>
      </div>
    );
  }

  return <PartnerDashboard partner={partner} ready={ready} />;
}
