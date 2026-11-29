import * as React from "react";
import { Heading, Text, Link } from "@react-email/components";
import { Layout } from "./_components/Layout";
import { BrandButton } from "./_components/Button";
import { color } from "./_components/tokens";
import { COMPANY } from "@/lib/brand";

// Sent once, when someone asks for their free address check by email
// (/check, migration 0020). It repeats what the page said, no more, and says
// exactly what else we will send: nothing, or one note if they asked for it.

export interface CoverageCheckProps {
  headline: string;
  detail: string;
  timing: string;
  /** One line from the public record, with its source, or undefined. */
  teaser?: { line: string; source: string };
  /** Where they are, e.g. "Philadelphia, PA". Never the street address. */
  where?: string;
  canOrder: boolean;
  wantsUpdates: boolean;
  orderUrl: string;
  sampleUrl: string;
  blockUrl: string;
  unsubscribeUrl: string;
}

export const subject = (p?: CoverageCheckProps) =>
  p?.canOrder ? `${COMPANY}: yes, we can model your house` : `${COMPANY}: we can't model your area yet`;

export default function CoverageCheck(p: CoverageCheckProps) {
  return (
    <Layout preview={p.headline}>
      <Heading as="h1" style={{ fontSize: 26, fontWeight: 800, letterSpacing: "-0.02em", margin: "4px 0 14px", color: color.ink }}>
        {p.headline}
      </Heading>
      {p.where ? <Text style={{ margin: "0 0 6px", color: color.muted }}>The block you checked, in {p.where}.</Text> : null}
      <Text style={{ margin: "0 0 14px" }}>{p.detail}</Text>
      {p.teaser ? (
        <Text style={{ margin: "0 0 14px", borderLeft: `3px solid ${color.ink}`, paddingLeft: 12 }}>
          <strong>From the public record:</strong> {p.teaser.line}{" "}
          <span style={{ color: color.muted }}>({p.teaser.source})</span>
        </Text>
      ) : null}
      <Text style={{ margin: "0 0 18px" }}>{p.timing}</Text>
      {p.canOrder ? (
        <BrandButton href={p.orderUrl}>Order the report</BrandButton>
      ) : (
        <BrandButton href={p.blockUrl}>See the free block record</BrandButton>
      )}
      <Text style={{ margin: "18px 0 14px" }}>
        Before you decide, read a whole report first: <Link href={p.sampleUrl}>the sample report</Link>, free, no sign-up.
      </Text>
      <Text style={{ margin: "0 0 14px", color: color.muted }}>
        {p.wantsUpdates
          ? p.canOrder
            ? "You asked for one more note when reports open to you. We will send that, and nothing else."
            : "We're working on it, and we'll write once when we can model this place. Nothing else."
          : "That is the only email this check sends."}{" "}
        <Link href={p.unsubscribeUrl}>Forget my email</Link>: one click, and we delete what we kept.
      </Text>
    </Layout>
  );
}
