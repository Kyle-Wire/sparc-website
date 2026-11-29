import type { Metadata } from "next";
import { withPage } from "@/lib/seo";
import { Playground } from "@/components/playground/Playground";
import type { Lattice } from "@/lib/house/flood-lab";
import lattice from "@/lib/house/sample-flood-lattice.json";
import sample from "@/lib/playground/sample-playground.json";
import type { Playground as PG } from "@/lib/playground/types";
import { DemoShell } from "../DemoShell";

export const metadata: Metadata = withPage("/example/account/playground", {
  title: "Home playground: try projects on a sample house",
  description:
    "Turn on a French drain, a rain garden, a shade tree or a fence and see what flood, heat, ground and wind models made for one real Philadelphia row house say.",
});

export default function DemoPlayground() {
  return (
    <DemoShell active="playground">
      <div className="hx">
        <div>
          <h2 style={{ fontSize: 30, fontWeight: 800, letterSpacing: "-0.02em", margin: 0 }}>What if you change the house?</h2>
          <p style={{ color: "var(--ink-2)", marginTop: 8, maxWidth: "66ch" }}>
            Every buyer gets a playground for their own house. Turn on a project and each model shows what it does, from runs made
            for that house alone. This is Sample A, a real South Street row house, with its address and map left out.
          </p>
        </div>
        <Playground pg={sample as unknown as PG} flood={{ lattice: lattice as unknown as Lattice }} planKey="sparc-plan:sample-a" requestUrl={null} />
      </div>
    </DemoShell>
  );
}
