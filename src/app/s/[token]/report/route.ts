import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { openShare } from "@/lib/share/server";
import { versionsByOrder, versionPath } from "@/lib/payments/versions";

export const runtime = "nodejs";

// The full report from a share link, only when the buyer allowed it. The
// newest version (updates keep older ones in the buyer's account), through a
// link that lasts five minutes, as the buyer's own download does.
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const s = await openShare(token, { count: false });
  if (!s || !s.allow_full || !s.report_path) return NextResponse.json({ error: "not found" }, { status: 404 });

  const admin = createSupabaseAdminClient();
  let path = s.report_path;
  let label = "1.0";
  try {
    const { data } = await admin.storage.from("reports").list(s.user_id, { limit: 1000 });
    const latest = versionsByOrder((data ?? []).map((f) => f.name)).get(s.order_id)?.at(-1);
    if (latest && latest.label !== "1.0") {
      path = versionPath(s.user_id, s.order_id, latest);
      label = latest.label;
    }
  } catch {
    /* v1.0 is still there */
  }
  const { data, error } = await admin.storage.from("reports").createSignedUrl(path, 300, { download: `house-report-v${label}.pdf` });
  if (error || !data?.signedUrl) return NextResponse.json({ error: "could not open the file, please try again" }, { status: 502 });
  const res = NextResponse.redirect(data.signedUrl, { status: 303 });
  res.headers.set("Referrer-Policy", "no-referrer");
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}
