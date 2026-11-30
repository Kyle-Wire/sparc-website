import * as React from "react";
import { Heading, Link, Text } from "@react-email/components";
import { Layout } from "./_components/Layout";
import { BrandButton } from "./_components/Button";
import { Steps, h1, p, small } from "./_components/Steps";
import { COMPANY, SITE_URL } from "@/lib/brand";

// Sent once, 30 days after delivery (src/lib/lifecycle/schedule.ts). Not a
// sales email: it reminds the buyer what the report is for now, asks if
// anything turned out wrong at the house (corrections are free forever,
// business/15-update-policy.md), and links the short survey if there is one.
// It carries an unsubscribe link.

export interface ReportCheckinProps {
  firstName?: string;
  address: string;
  /** "November 30" */
  deliveredOn: string;
  /** "November 30, 2027": the end of the free update year. */
  updatesUntil: string;
  accountUrl: string;
  /** The post-report survey (thread "Add funnel analytics and buyer survey"), when it exists. */
  surveyUrl?: string;
  unsubscribeUrl: string;
}

export const subject = () => `${COMPANY}: a month with your house report`;

const USES = [
  { label: "Walk the house with it", what: "The back pages list what to check at the house, finding by finding. Take it to the final walk-through." },
  { label: "Show it to the people you pay", what: "Your inspector, a contractor or an insurance agent. Send the PDF as it is: it carries its own sources and ranges." },
  { label: "Keep it with the house papers", what: "It is yours. The atlas on your drive opens with no internet, years from now." },
];

export default function ReportCheckin({ firstName, address, deliveredOn, updatesUntil, accountUrl, surveyUrl, unsubscribeUrl }: ReportCheckinProps) {
  return (
    <Layout preview="Three ways people use it a month on, and one question for you." unsubscribeUrl={unsubscribeUrl}>
      <Heading as="h1" style={h1}>
        A month with your report.
      </Heading>
      <Text style={p}>{firstName ? `Hi ${firstName},` : "Hello,"}</Text>
      <Text style={p}>
        You got the report for <strong>{address}</strong> on {deliveredOn}. A month on, this is what it is most useful
        for:
      </Text>
      <Steps items={USES} />
      <Text style={p}>
        <strong>One question.</strong> Did anything in it turn out wrong once you saw the house, or something we
        missed? Reply and tell us. If we got something wrong, we correct it and send you the new version, free, for as
        long as {COMPANY} exists. Other updates are free until {updatesUntil}.
      </Text>
      {surveyUrl ? (
        <Text style={p}>
          If you have two minutes, <Link href={surveyUrl}>five short questions</Link> tell us what to make better. No
          reward, and no wrong answers.
        </Text>
      ) : null}
      <BrandButton href={accountUrl}>Open your report</BrandButton>
      <Text style={small}>
        Something in it worrying you? <Link href={`${SITE_URL}/next-steps`}>Here is who can check it</Link>, and what to
        ask them. Kyle, {COMPANY}
      </Text>
    </Layout>
  );
}
