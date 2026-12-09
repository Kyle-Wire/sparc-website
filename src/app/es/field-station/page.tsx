import type { Metadata } from "next";
import { withPage } from "@/lib/seo";
import { HubPage } from "@/components/hub/HubPage";
import { HUB_ES } from "@/lib/copy/hub";
import * as ES from "@/lib/copy/marketing.es";

// Field Station in Spanish: the same layout as /field-station with the words of HUB_ES (src/lib/copy/hub.ts).
// Like /es, it says the translation has not been read by a native speaker while REVIEW_STATE is "machine".

const base = withPage("/es/field-station", { title: HUB_ES.title, description: HUB_ES.description });
export const metadata: Metadata = { ...base, alternates: { canonical: "/es/field-station", languages: { en: "/field-station", es: "/es/field-station" } } };

export default function FieldStationSpanish() {
  const top = (
    <div className="wrap" style={{ paddingTop: 16 }}>
      <p className="lang-note">
        {ES.UI.partial}
        {ES.REVIEW_STATE === "machine" ? ` ${ES.UI.review}` : ""}
      </p>
    </div>
  );
  return <HubPage copy={HUB_ES} top={top} />;
}
