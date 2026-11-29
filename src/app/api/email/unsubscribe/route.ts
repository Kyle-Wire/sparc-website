import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { unsubscribeValid } from "@/lib/lifecycle/links";

export const runtime = "nodejs";

// Stops the check-in, referral and "updates end soon" emails
// (profiles.email_lifecycle_opt_out, migration 0015). Two callers: the button
// on /email/unsubscribe, and mail apps' one-click unsubscribe (RFC 8058),
// which POST "List-Unsubscribe=One-Click" to the List-Unsubscribe URL. The
// signed token is the authority, so no sign-in or origin check is needed:
// the only thing it can do is stop mail. Order, correction and storm emails
// the buyer chose are not affected.
export async function POST(req: NextRequest) {
  const u = req.nextUrl.searchParams.get("u") ?? "";
  const t = req.nextUrl.searchParams.get("t") ?? "";
  let ok = false;
  try {
    ok = unsubscribeValid(u, t);
  } catch {
    ok = false;
  }
  if (!ok) return NextResponse.json({ error: "invalid link" }, { status: 400 });
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("profiles").update({ email_lifecycle_opt_out: true }).eq("id", u);
  if (error) {
    console.error("[email/unsubscribe] failed:", error);
    return NextResponse.json({ error: "try again" }, { status: 500 });
  }
  const oneClick = (req.headers.get("content-type") ?? "").includes("application/x-www-form-urlencoded") && (await req.text()).includes("List-Unsubscribe=One-Click");
  if (oneClick) return new NextResponse(null, { status: 200 });
  return NextResponse.redirect(new URL("/email/unsubscribe?done=1", req.url), { status: 303 });
}
