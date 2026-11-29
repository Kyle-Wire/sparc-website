import * as React from "react";
import { Heading, Text, Link } from "@react-email/components";
import { Layout } from "./_components/Layout";
import { BrandButton } from "./_components/Button";
import { color } from "./_components/tokens";
import { COMPANY } from "@/lib/brand";

// The one follow-up note from the address check (migration 0020): sent by
// scripts/coverage-notify.ts to someone who asked for it, when we can now
// model the block they checked, or when reports open to them. Sent once.

export interface CoverageNowProps {
  /** "now_covered": the block was a "not yet" and the check now says yes.
   *  "open": reports opened to everyone and the block can be modelled. */
  reason: "now_covered" | "open";
  where?: string;
  orderUrl: string;
  checkUrl: string;
  sampleUrl: string;
  unsubscribeUrl: string;
}

export const subject = (p?: CoverageNowProps) =>
  p?.reason === "open" ? `${COMPANY}: house reports are open` : `${COMPANY}: we can model your area now`;

export default function CoverageNow(p: CoverageNowProps) {
  const now = p.reason === "now_covered";
  return (
    <Layout preview={now ? "The data we were missing for your block is here." : "You asked us to tell you when reports open."}>
      <Heading as="h1" style={{ fontSize: 26, fontWeight: 800, letterSpacing: "-0.02em", margin: "4px 0 14px", color: color.ink }}>
        {now ? "Good news: we can model your area now." : "House reports are open."}
      </Heading>
      <Text style={{ margin: "0 0 14px" }}>
        {now
          ? `When you checked${p.where ? ` a block in ${p.where}` : ""}, we couldn't model it because of a data limit. That data is now there, and the check says yes.`
          : `You asked us to write when reports open to you. They have, and the block you checked${p.where ? ` in ${p.where}` : ""} is one we can model.`}
      </Text>
      <Text style={{ margin: "0 0 18px" }}>
        <Link href={p.checkUrl}>See the check again</Link>, or order when you are ready. You pay only when the report is ready.
      </Text>
      <BrandButton href={p.orderUrl}>Order the report</BrandButton>
      <Text style={{ margin: "18px 0 14px" }}>
        Read a whole one first if you like: <Link href={p.sampleUrl}>the sample report</Link>.
      </Text>
      <Text style={{ margin: "0 0 14px", color: color.muted }}>
        This was the one note you asked for. We will not write again about this check.{" "}
        <Link href={p.unsubscribeUrl}>Forget my email</Link>: one click, and we delete what we kept.
      </Text>
    </Layout>
  );
}
