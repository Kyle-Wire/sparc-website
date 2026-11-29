import * as React from "react";
import { Heading, Text } from "@react-email/components";
import { Layout } from "./_components/Layout";
import { BrandButton } from "./_components/Button";
import { Callout, h1, p, small } from "./_components/Steps";
import { COMPANY } from "@/lib/brand";

// Sent once, 30 days before the free update year ends (delivery + 335 days;
// src/lib/lifecycle/schedule.ts). It says what ends and what does not
// (business/15-update-policy.md, option B). Nothing to buy: there is no paid
// update plan, so it sells nothing.

export interface ReportUpdatesEndingProps {
  address: string;
  /** "November 30, 2027" */
  endsOn: string;
  /** How many updated versions the buyer received, for one honest line. */
  versionsSent: number;
  accountUrl: string;
  unsubscribeUrl: string;
}

export const subject = () => `${COMPANY}: your free report updates end in a month`;

export default function ReportUpdatesEnding({ address, endsOn, versionsSent, accountUrl, unsubscribeUrl }: ReportUpdatesEndingProps) {
  return (
    <Layout preview={`Updates for ${address} end ${endsOn}. Corrections never end.`} unsubscribeUrl={unsubscribeUrl}>
      <Heading as="h1" style={h1}>
        Your free updates end in a month.
      </Heading>
      <Callout kicker="Free updates end">{endsOn}</Callout>
      <Text style={p}>
        For a year we have sent you a new version of the report for <strong>{address}</strong> whenever a finding
        changed or a hazard was added.{" "}
        {versionsSent > 0
          ? `You got ${versionsSent} ${versionsSent === 1 ? "update" : "updates"}; every version is still in your account.`
          : "Nothing changed enough to send one, which is good news about the first version."}
      </Text>
      <Text style={p}>
        <strong>What does not end: corrections.</strong> If we ever find a mistake in your report, we fix it and send
        it to you, free, for as long as {COMPANY} exists.
      </Text>
      <BrandButton href={accountUrl}>Open your report</BrandButton>
      <Text style={small}>Nothing to do and nothing to buy. Questions: reply to this email.</Text>
    </Layout>
  );
}
