import { NextRequest, NextResponse } from "next/server";
import { isSameOrigin } from "@/lib/require-same-origin";
import { ownOrder } from "@/lib/house/server";
import { revokeShare } from "@/lib/share/server";

export const runtime = "nodejs";

// POST from "Turn off" on /account/house/[id]/share. Takes effect on the next
// open of the link: the shared page reads the row every time.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string; shareId: string }> }) {
  const { id, shareId } = await params;
  if (!isSameOrigin(req)) return NextResponse.json({ error: "cross-origin" }, { status: 403 });
  const own = await ownOrder(id);
  if (!own || !/^[0-9a-f-]{36}$/i.test(shareId)) return NextResponse.json({ error: "not found" }, { status: 404 });
  const ok = await revokeShare(own.userId, shareId);
  return NextResponse.redirect(new URL(`/account/house/${id}/share?${ok ? "off" : "error"}=${ok ? shareId : "off-failed"}`, req.url), { status: 303 });
}
