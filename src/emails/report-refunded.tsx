import * as React from "react";
import { Heading, Text } from "@react-email/components";
import { Layout } from "./_components/Layout";
import { color } from "./_components/tokens";
import { COMPANY } from "@/lib/brand";

// Sent when an order is refunded in full (Stripe's charge.refunded). Added 1
// December 2026 after the test order found that only our inbox heard about a
// refund: the buyer was left to notice it on their statement. It says how much
// went back, to which card, and how long banks usually take, and nothing else.

export interface ReportRefundedProps {
  address: string;
  /** What went back to the card, tax included, e.g. "$214.92". */
  amount: string;
  testMode?: boolean;
}

export const subject = () => `${COMPANY}: we refunded your house report`;

export default function ReportRefunded({ address, amount, testMode }: ReportRefundedProps) {
  return (
    <Layout preview={`${amount} is on its way back to your card.`}>
      <Heading as="h1" style={{ fontSize: 28, fontWeight: 800, letterSpacing: "-0.02em", margin: "4px 0 14px", color: color.ink }}>
        We refunded your report.
      </Heading>
      {testMode ? (
        <Text style={{ margin: "0 0 14px", color: color.muted }}>This was a test-mode order. No money moved.</Text>
      ) : null}
      <Text style={{ margin: "0 0 14px" }}>
        We sent <strong>{amount}</strong> back to the card you paid with for the report on <strong>{address}</strong>. That is
        the whole amount, sales tax included.
      </Text>
      <Text style={{ margin: "0 0 14px" }}>
        Banks usually show a refund within 5 to 10 business days. If it has not appeared after that, reply to this email.
      </Text>
      <Text style={{ margin: "18px 0 0", fontSize: 13, color: color.muted }}>A person reads every reply.</Text>
    </Layout>
  );
}
