import * as React from "react";
import { Heading, Text } from "@react-email/components";
import { Layout } from "./_components/Layout";
import { BrandButton } from "./_components/Button";
import { Callout, h1, p, small } from "./_components/Steps";
import { COMPANY } from "@/lib/brand";

// Sent once when an order is not delivered by the promised day: automatically
// the working day after (src/lib/lifecycle/schedule.ts), or earlier by hand
// with a new date (scripts/lifecycle.ts late). It leads with the miss, gives
// the buyer the choice the Terms give them, and never asks them to wait.

export interface ReportRunningLateProps {
  address: string;
  /** "Tuesday, December 1": the promise we are missing. */
  promisedBy: string;
  /** "Thursday, December 3": our honest new date, if we have one. */
  newDate?: string;
  /** Why, in one plain sentence, if we know. */
  reason?: string;
  rush?: boolean;
  /** "Friday, December 4", if the buyer gave one. */
  deadline?: string;
  accountUrl: string;
  testMode?: boolean;
}

export const subject = () => `${COMPANY}: your house report is late`;

export default function ReportRunningLate({ address, promisedBy, newDate, reason, rush, deadline, accountUrl, testMode }: ReportRunningLateProps) {
  return (
    <Layout preview={`We will not have the report for ${address} by ${promisedBy}. You can cancel and pay nothing.`}>
      <Heading as="h1" style={h1}>
        We are late with your report.
      </Heading>
      {testMode ? <Text style={p}>Test-mode order. No money will move.</Text> : null}
      <Text style={p}>
        <strong>We promised the report for {address} by {promisedBy}, and we have not made it.</strong>{" "}
        {reason ?? "A person is still checking it, and we will not send it before that is done."}
      </Text>
      {newDate ? <Callout kicker="Our new date" tone="accent">{newDate}</Callout> : null}
      {deadline ? (
        <Text style={p}>
          You told us your inspection period ends {deadline}. If the report is no use to you after that, cancel now.
        </Text>
      ) : null}
      <Text style={p}>
        Your choice, and either is fine with us. <strong>Cancel</strong> from your account and nothing is charged; the
        saved card is removed. Or <strong>wait</strong>, and we charge only when the report is in your account
        {rush ? ", without the rush fee: we drop it because we missed the rush date" : ""}.
      </Text>
      <BrandButton href={accountUrl}>Cancel or keep your order</BrandButton>
      <Text style={small}>We are sorry. Reply to this email and a person will answer, the same day.</Text>
    </Layout>
  );
}
