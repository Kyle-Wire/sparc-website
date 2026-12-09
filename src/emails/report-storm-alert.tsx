import * as React from "react";
import { Heading, Link, Text } from "@react-email/components";
import { Layout } from "./_components/Layout";
import { BrandButton } from "./_components/Button";
import { Callout, h1, p, small } from "./_components/Steps";
import { color } from "./_components/tokens";
import { COMPANY } from "@/lib/brand";

// Field Station (CHI D59, tools/stormahead): an official National Weather
// Service product covers the buyer's house, and the report already shows what
// that kind of storm does there. Sent only to buyers whose profile allows it
// for that stage (profiles.alert_watching / alert_preparing, migration 0013),
// once per product (src/lib/lifecycle/schedule.ts stormKey). It never says
// more than the NWS product and the report: it is a pointer to both.
// Field Station's voice rules (CHI tools/stormahead/messages.py BANNED) hold for
// our own words: the NWS product's name appears only in the official line and
// the subject. storm-words.test.ts checks every hazard and stage.

export type StormStage = "watching" | "preparing";
export type StormHazard = "flood" | "wind" | "heat" | "winter";

export interface ReportStormAlertProps {
  address: string;
  stage: StormStage;
  hazard: StormHazard;
  /** The NWS product's own headline, e.g. "Flash Flood Watch until 8 PM EST Tuesday". */
  headline: string;
  /** "NWS Mount Holly" */
  issuedBy: string;
  /** The product on weather.gov. */
  officialUrl: string;
  /** One line from the report's records for this hazard, e.g. "In the 100-year 1-hour storm, water stood 0.4 m deep at the front door (range 0.2-0.6 m)." */
  reportLine?: string;
  /** The report section for this hazard in the account. */
  sectionUrl: string;
  /** Where the buyer turns these off or changes them. */
  preferencesUrl: string;
  testMode?: boolean;
}

const WORD: Record<StormHazard, string> = { flood: "flooding", wind: "strong wind", heat: "dangerous heat", winter: "a winter storm" };
// A watch says it may happen; a warning says it is happening or about to. The heading says no more than the stage.
const HEAD: Record<StormStage, (w: string) => string> = {
  watching: (w) => `Heads up: ${w} is possible near your house.`,
  preparing: (w) => `Get ready: ${w} is expected near your house.`,
};
const TONE: Record<StormHazard, string> = { flood: color.flood, wind: color.wind, heat: color.heat, winter: color.ink2 };
const DO: Record<StormHazard, string> = {
  flood: "Move the car off the low side of the street, clear the drain by the door, and take what matters out of the basement.",
  wind: "Bring in what can blow, park away from trees and the corners where your report shows the strongest gusts, and charge phones tonight.",
  heat: "Plan the hottest hours indoors or in the shade the report shows, and check on neighbors who live alone.",
  winter: "Know where the drifts and plow banks land on the report's map, and keep the downspouts and the walk clear.",
};

export const subject = (pr?: ReportStormAlertProps) =>
  pr ? `${pr.stage === "preparing" ? "Prepare now" : "Heads up"}: ${pr.headline}` : `${COMPANY}: storm alert for your house`;

export default function ReportStormAlert(pr: ReportStormAlertProps) {
  const { address, stage, hazard, headline, issuedBy, officialUrl, reportLine, sectionUrl, preferencesUrl, testMode } = pr;
  return (
    <Layout preview={`${headline}. What your report shows for ${address}.`}>
      {/* Official first, always (CHI D59 item 3): the NWS product opens the message. */}
      <Callout kicker={`Official · ${issuedBy}`} tone="accent">
        {headline}
      </Callout>
      <Text style={{ margin: "0 0 6px", fontFamily: "monospace", fontSize: 11, letterSpacing: "0.12em", textTransform: "uppercase", color: TONE[hazard] }}>
        Field Station · {stage === "preparing" ? "prepare now" : "watching"}
      </Text>
      <Heading as="h1" style={h1}>
        {HEAD[stage](WORD[hazard])}
      </Heading>
      {testMode ? <Text style={p}>Test alert. Nothing has been issued.</Text> : null}
      {reportLine ? (
        <Text style={p}>
          <strong>What your report shows for {address}:</strong> {reportLine}
        </Text>
      ) : null}
      <Text style={p}>
        <strong>{stage === "preparing" ? "Worth doing today:" : "Worth knowing now:"}</strong> {DO[hazard]}
      </Text>
      <BrandButton href={sectionUrl}>Open that page of your report</BrandButton>
      <Text style={small}>
        Follow the National Weather Service and your local officials first.{" "}
        <Link href={officialUrl}>The full {issuedBy} notice</Link>. We send this only because you asked for{" "}
        {stage === "preparing" ? "prepare-now" : "watching"} alerts; <Link href={preferencesUrl}>change or stop them</Link>.
      </Text>
    </Layout>
  );
}
