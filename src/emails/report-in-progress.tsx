import * as React from "react";
import { Heading, Text } from "@react-email/components";
import { Layout } from "./_components/Layout";
import { BrandButton } from "./_components/Button";
import { Callout, Steps, h1, p, small } from "./_components/Steps";
import { COMPANY } from "@/lib/brand";

// Sent once, when a person starts work on an order (scripts/report-order.ts
// start, which the order runner calls). The steps are the account tracker's
// (src/lib/house/progress.ts STEPS), so the email and the page say the same.

export interface ReportInProgressProps {
  address: string;
  /** "Friday, December 4": the last day of the promise. */
  readyBy: string;
  rush?: boolean;
  accountUrl: string;
  steps: { label: string; what: string }[];
  /** A note from the person running it, if any. */
  note?: string;
  testMode?: boolean;
}

export const subject = () => `${COMPANY}: we have started your house report`;

export default function ReportInProgress({ address, readyBy, rush, accountUrl, steps, note, testMode }: ReportInProgressProps) {
  return (
    <Layout preview={`Work has started on ${address}. Ready by ${readyBy} at the latest.`}>
      <Heading as="h1" style={h1}>
        We have started on your house.
      </Heading>
      {testMode ? <Text style={p}>Test-mode order. No money will move.</Text> : null}
      <Text style={p}>
        Our models are now running for <strong>{address}</strong> and the streets around it. Here is what happens, in
        order. Your account shows each step as it finishes.
      </Text>
      <Steps items={steps} />
      <Callout kicker={rush ? "Rush: ready by" : "Ready by"}>{readyBy}, at the latest</Callout>
      {note ? <Text style={p}>{note}</Text> : null}
      <Text style={p}>
        {rush
          ? "If we miss that date, we drop the rush fee without you asking, and you can still cancel and pay nothing."
          : "If we miss that date, we tell you, and you can cancel and pay nothing."}{" "}
        Nothing is charged until the report is in your account.
      </Text>
      <BrandButton href={accountUrl}>Follow your report</BrandButton>
      <Text style={small}>Questions, or a date that has changed: reply to this email. A person reads it.</Text>
    </Layout>
  );
}
