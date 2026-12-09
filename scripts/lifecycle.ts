/**
 * The buyer email lifecycle, by hand. Dry run unless --send AND
 * LIFECYCLE_SEND=true (and RESEND_API_KEY) are set.
 *
 *   export NEXT_PUBLIC_SUPABASE_URL=...  SUPABASE_SERVICE_ROLE_KEY=...  EMAIL_LINK_SECRET=...
 *   npx tsx scripts/lifecycle.ts due [--send] [--order <id>]       # every timed email due now (late, feedback, check-in, referral, updates ending)
 *   npx tsx scripts/lifecycle.ts late <order-id> ["Thursday, December 3"] ["why, one sentence"] [--send]
 *   npx tsx scripts/lifecycle.ts storm-place <w,s,e,n> <watching|preparing> <hazard> "<headline>" "<issued by>" <url> <product-id> [--send]
 *       every delivered order whose house lies in the box: what Field Station's watcher calls (CHI watch.py once --dispatch)
 *   npx tsx scripts/lifecycle.ts storm <order-id> <watching|preparing> <flood|wind|heat|winter> "<NWS headline>" "<issued by>" <weather.gov url> <product-id> ["what the report shows"] [--send]
 *
 * Field Station (CHI tools/stormahead) finds the product and the stage; this
 * sends it to buyers whose profile allows that stage, once per product and
 * stage. Storm alerts also need STORM_ALERTS_SEND=true (CHI D59: not before
 * the silent season is read, the lawyer has answered, and Kyle says so). Schedule and rules: src/lib/lifecycle/schedule.ts.
 */

import { createClient } from "@supabase/supabase-js";
import { runLifecycle, sendLate, sendStorm, sendStormForPlace, summary, sendingOn, stormSendingOn, type Box } from "../src/lib/lifecycle/run";
import type { StormHazard } from "../src/emails/report-storm-alert";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://sparclabs.co";

async function main() {
  const argv = process.argv.slice(2);
  const send = argv.includes("--send");
  const oi = argv.indexOf("--order");
  const orderId = oi >= 0 ? argv[oi + 1] : undefined;
  const args = argv.filter((a, i) => a !== "--send" && a !== "--order" && (oi < 0 || i !== oi + 1));
  const [cmd, ...rest] = args;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.");
    process.exitCode = 2;
    return;
  }
  const db = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const opts = { send, site: SITE, orderId };
  if (send && !sendingOn(opts)) console.warn("--send given, but LIFECYCLE_SEND is not \"true\" (or RESEND_API_KEY is unset): dry run.");

  if (cmd === "due") {
    console.log(summary(await runLifecycle(db, opts)));
    return;
  }
  if (cmd === "late" && rest[0]) {
    const r = await sendLate(db, rest[0], rest[1], rest[2], opts);
    console.log(summary([r]));
    return;
  }
  if (cmd === "storm-place" && rest.length >= 7) {
    const [boxText, stage, hazard, headline, issuedBy, officialUrl, productId] = rest;
    const box = boxText.split(",").map(Number);
    if (box.length !== 4 || box.some((n) => !Number.isFinite(n))) throw new Error("box is w,s,e,n");
    if (stage !== "watching" && stage !== "preparing") throw new Error("stage is watching or preparing");
    if (!["flood", "wind", "heat", "winter"].includes(hazard)) throw new Error("hazard is flood, wind, heat or winter");
    if (send && !stormSendingOn(opts)) console.warn("Storm alerts also need STORM_ALERTS_SEND=\"true\" (CHI D59): dry run.");
    const rows = await sendStormForPlace(db, box as Box, { stage, hazard: hazard as StormHazard, headline, issuedBy, officialUrl, productId }, opts);
    for (const r of rows) console.log("skipped" in r ? `${r.orderId}  skipped: ${r.skipped}` : summary([r]));
    if (!rows.length) console.log("No delivered order in that box.");
    return;
  }
  if (cmd === "storm" && rest.length >= 7) {
    const [order, stage, hazard, headline, issuedBy, officialUrl, productId, reportLine] = rest;
    if (stage !== "watching" && stage !== "preparing") throw new Error("stage is watching or preparing");
    if (!["flood", "wind", "heat", "winter"].includes(hazard)) throw new Error("hazard is flood, wind, heat or winter");
    const r = await sendStorm(db, { orderId: order, stage, hazard: hazard as StormHazard, headline, issuedBy, officialUrl, productId, reportLine }, opts);
    console.log("skipped" in r ? `Skipped: ${r.skipped}` : summary([r]));
    return;
  }
  console.error("Usage: see the top of scripts/lifecycle.ts");
  process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
