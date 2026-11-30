import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { isSameOrigin } from "@/lib/require-same-origin";
import { checkRateLimit } from "@/lib/rate-limit";
import { paymentProvider } from "@/lib/payments";
import { confirmed, planClose, type CloseOrder } from "@/lib/account/close";
import { opsAlert } from "@/lib/ops/alert";

export const runtime = "nodejs";

// POST from "Delete my account" on /account/settings (src/lib/account/close.ts
// says what goes and what stays). Same origin, signed in, the word typed.
export async function POST(req: NextRequest) {
  const back = (q: string) => NextResponse.redirect(new URL(`/account/settings?${q}`, req.url), { status: 303 });
  if (!isSameOrigin(req)) return NextResponse.json({ error: "cross-origin" }, { status: 403 });

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/login?next=%2Faccount%2Fsettings", req.url), { status: 303 });

  const rl = await checkRateLimit("apiWrite", `account-delete:${user.id}`);
  if (!rl.ok) return back("close=error");
  const form = await req.formData();
  if (!confirmed(form.get("confirm"))) return back("close=confirm");

  const admin = createSupabaseAdminClient();
  const { data: rows, error } = await admin
    .from("report_orders")
    .select("id,status,provider_customer_id,paid_at,delivered_at")
    .eq("user_id", user.id)
    .returns<CloseOrder[]>();
  if (error) {
    console.error("[account/delete] orders not read:", error);
    return back("close=error");
  }
  const plan = planClose(rows ?? []);
  if (!plan.ok) return back("close=open-orders");

  const step = async (what: string, f: () => PromiseLike<{ error: unknown } | void>) => {
    const r = await f();
    if (r && r.error) throw new Error(`${what}: ${(r.error as { message?: string }).message ?? String(r.error)}`);
  };
  try {
    const provider = paymentProvider();
    for (const o of plan.remove) {
      if (process.env.STRIPE_SECRET_KEY) await provider.deleteCustomer(o.provider_customer_id, o.id).catch((e) => console.warn("[account/delete] customer kept:", e));
      await step("payment events", () => admin.from("payment_events").update({ order_id: null }).eq("order_id", o.id));
      await step("unsold order", () => admin.from("report_orders").delete().eq("id", o.id).eq("user_id", user.id));
    }
    for (const { order, eraseAfter } of plan.detach) {
      await step("paid order", () =>
        admin.from("report_orders").update({ user_id: null, former_user_id: user.id, erase_after: eraseAfter, updated_at: new Date().toISOString() }).eq("id", order.id).eq("user_id", user.id));
    }
    if (user.email) {
      await step("waitlist", () =>
        admin.from("report_waitlist").update({ status: "left", address: null, left_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("email", user.email!.toLowerCase()).in("status", ["waiting", "invited"]));
    }
    await step("login", () => admin.auth.admin.deleteUser(user.id));
  } catch (e) {
    console.error("[account/delete] stopped:", e);
    await opsAlert({ key: `account-delete:${user.id}`, subject: "An account could not be closed", lines: [`User: ${user.id}`, `Stopped at: ${(e as Error).message}`, "Finish it by hand in Supabase; the buyer was told it did not complete."] }, { admin });
    return back("close=error");
  }
  await supabase.auth.signOut().catch(() => undefined);
  return NextResponse.redirect(new URL("/?account=closed", req.url), { status: 303 });
}
