import type { Metadata } from "next";
import { withPage } from "@/lib/seo";
import { HomeLive } from "@/components/live/HomeLive";
import { assembleLive } from "@/lib/live/assemble";
import { homeState } from "@/lib/live/record";
import sampleHome from "@/lib/live/sample-home.json";
import { SAMPLE_HOUSE } from "@/lib/house/sample";
import { DemoShell } from "../DemoShell";

export const metadata: Metadata = withPage("/example/account/live", {
  title: "Your home, live: a sample house",
  description:
    "Today's official forecasts for a sample Philadelphia row house: what it feels like outside, the rivers and tides nearby, Field Station, the ground under the block, and the house's own record.",
});

// Refreshed every ten minutes, like the feeds it reads.
export const revalidate = 600;

// Sample A's area: central Philadelphia, rounded to the 2 km forecast grid. Never the house.
const AREA = { lat: 39.94, lon: -75.16 };

export default async function DemoLive() {
  const props = await assembleLive({
    label: "Sample A · row house",
    house: SAMPLE_HOUSE,
    state: homeState(sampleHome),
    point: AREA,
    mine: [],
    catalog: null,
    post: null,
    playgroundHref: "/example/account/playground",
  });
  return (
    <DemoShell active="live">
      <p className="lv-sub" style={{ marginBottom: 14 }}>
        This page is live: the weather, rivers and alerts below are today&apos;s, for central Philadelphia. The record (projects and storms) is
        Sample A&apos;s, including one sample entry.
      </p>
      <HomeLive {...props} />
    </DemoShell>
  );
}
