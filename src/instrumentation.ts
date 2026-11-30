// Server errors, reported without a paid tracker (back-end review W4, 29
// November 2026). Next calls onRequestError for every error it catches while
// rendering a page, running a route handler, a server action or the proxy.
// Each one is logged as one JSON line (Vercel's runtime logs, searchable) and
// sends one ops alert email per route and error per 12 hours
// (src/lib/ops/alert.ts). The request's headers are not logged: they carry
// cookies.
import type { Instrumentation } from "next";

export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const message = err instanceof Error ? err.message : String(err);
  const digest = typeof err === "object" && err !== null && "digest" in err ? String((err as { digest: unknown }).digest) : undefined;
  const path = request.path.split("?")[0];
  console.error(JSON.stringify({ at: "onRequestError", message: message.slice(0, 500), digest, method: request.method, path, route: context.routePath, type: context.routeType }));
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { opsAlert } = await import("@/lib/ops/alert");
    const { createSupabaseAdminClient } = await import("@/lib/supabase/server");
    let admin = null;
    try {
      admin = createSupabaseAdminClient();
    } catch {
      // Not configured: the alert still sends, without the once-per-window check.
    }
    await opsAlert({
      key: `error:${context.routePath}:${(digest ?? message).slice(0, 80)}`,
      subject: `Server error on ${context.routePath}`,
      lines: [`${request.method} ${path}`, `Route: ${context.routePath} (${context.routeType})`, `Error: ${message.slice(0, 500)}`, digest ? `Digest: ${digest}` : null, "Vercel, Logs: search for the digest or the path."],
    }, { admin });
  } catch (e) {
    console.error("[instrumentation] alert failed:", e);
  }
};
