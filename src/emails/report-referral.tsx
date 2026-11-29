import * as React from "react";
import { Heading, Link, Text } from "@react-email/components";
import { Layout } from "./_components/Layout";
import { BrandButton } from "./_components/Button";
import { h1, p, small } from "./_components/Steps";
import { COMPANY } from "@/lib/brand";

// Sent once, 45 days after delivery, to buyers who did not unsubscribe and
// were not refunded (src/lib/lifecycle/schedule.ts). No reward of any kind:
// RESPA treats a home inspection as a settlement service and bars giving
// anything of value for a referral (thread "Build a referral partner
// program", legal/08 Q7). No review ask in the same email (FTC 16 CFR 465).
// The link is the plain sample page with campaign tags, no per-buyer code.

export interface ReportReferralProps {
  firstName?: string;
  /** The sample report page, with campaign tags. */
  shareUrl: string;
  unsubscribeUrl: string;
}

export const subject = () => `${COMPANY}: know someone buying a house?`;

export default function ReportReferral({ firstName, shareUrl, unsubscribeUrl }: ReportReferralProps) {
  return (
    <Layout preview="If a friend is buying, this is the page to send them." unsubscribeUrl={unsubscribeUrl}>
      <Heading as="h1" style={h1}>
        Know someone buying a house?
      </Heading>
      <Text style={p}>{firstName ? `Hi ${firstName},` : "Hello,"}</Text>
      <Text style={p}>
        We are a small company, and we grow when buyers tell each other. If a friend or family member is looking at a
        house, the most useful thing you can send them is a real report to read before they spend anything.
      </Text>
      <BrandButton href={shareUrl}>See the sample report</BrandButton>
      <Text style={{ ...p, marginTop: 18 }}>
        Or forward this email. The link is the same for everyone: no code, no tracking of who sent whom, and nothing
        in it for you or for us beyond a buyer who knows their street.
      </Text>
      <Text style={small}>
        This is the only time we will ask. <Link href={unsubscribeUrl}>Stop emails like this</Link>. Kyle, {COMPANY}
      </Text>
    </Layout>
  );
}
