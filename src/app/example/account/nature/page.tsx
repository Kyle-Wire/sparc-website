import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NatureProfile } from "@/components/nature/NatureProfile";
import { natureEnabled } from "@/lib/nature/flag";
import { natureProfile } from "@/lib/nature/view";
import sample from "@/lib/nature/sample-a.json";
import { DemoShell } from "../DemoShell";

// Built, not public: answers 404 unless NATURE_PROFILE=1 (src/lib/nature/flag.ts),
// and stays out of search either way until Kyle launches it.
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Nature on the lot: a sample block",
  robots: { index: false, follow: false },
};

export default function DemoNature() {
  if (!natureEnabled()) notFound();
  const profile = natureProfile(sample);
  if (!profile) notFound();
  return (
    <DemoShell active="nature">
      <NatureProfile profile={profile} sample />
    </DemoShell>
  );
}
