import type { Metadata } from "next";
import { withPage } from "@/lib/seo";
import { HubPage } from "@/components/hub/HubPage";
import { HUB_EN } from "@/lib/copy/hub";

// Field Station, the home hub (was Storm Ahead until 9 Dec 2026; /storm-ahead redirects here). The report is the
// introductory product; Field Station is the continuing service for every hazard (Kyle, 9 Dec 2026). Voice rules
// are CHI D59's (tools/stormahead/): official status first, never contradict it, an evacuation order is the only
// message, never the words safe, all clear, stay or leave. Price: first 3 months free with the report, then $10 a month or $96 a year (Kyle, 9 Dec 2026).

const base = withPage("/field-station", { title: HUB_EN.title, description: HUB_EN.description });
export const metadata: Metadata = { ...base, alternates: { canonical: "/field-station", languages: { en: "/field-station", es: "/es/field-station" } } };

export default function FieldStationPage() {
  return <HubPage copy={HUB_EN} />;
}
