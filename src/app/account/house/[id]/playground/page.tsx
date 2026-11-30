import { notFound } from "next/navigation";
import { Playground } from "@/components/playground/Playground";
import { hasFloodLab, houseBundle, ownOrder, playgroundFile } from "@/lib/house/server";
import { planKey } from "@/lib/house/plan";
import { HAZARD_ORDER } from "@/lib/house/types";
import { basicPlayground } from "@/lib/playground/types";
import "@/components/house/house.css";

export const dynamic = "force-dynamic";

// The home playground for a buyer's own delivered house: their playground file
// (runs made for the house) and, for flood, their own emulator through
// /api/house/[id]/whatif/*. Paid only: ownOrder checks the session owns it.
export default async function PlaygroundPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const own = await ownOrder(id);
  if (!own || own.order.status !== "delivered") notFound();
  const [file, lab, bundle] = await Promise.all([playgroundFile(own.userId, id), hasFloodLab(own.userId, id), houseBundle(own.userId, id)]);
  const findings = HAZARD_ORDER.flatMap((k) => {
    const h = bundle?.hazards.find((x) => x.key === k);
    return h ? [{ key: k, line: `${h.headline} ${h.line}` }] : [];
  });
  const pg = file ?? basicPlayground(own.order.address, findings, lab);
  return (
    <div className="hx">
      <div>
        <div className="kicker">Your home playground</div>
        <h2 style={{ fontSize: 30, fontWeight: 800, letterSpacing: "-0.02em", margin: "6px 0 0" }}>What if you change the house?</h2>
        <p style={{ color: "var(--ink-2)", marginTop: 8, maxWidth: "66ch" }}>
          Turn on a project and see what each of your house’s models says about it: water in a storm, heat on a summer day, gusts in
          the biggest storms on record. Every line is a run made for this house. What hasn’t been run yet, you can ask for.
        </p>
      </div>
      <Playground
        pg={pg}
        flood={lab ? { files: { engine: `/api/house/${id}/whatif/engine`, model: `/api/house/${id}/whatif/model` } } : null}
        planKey={planKey(id)}
        requestUrl={`/api/house/${id}/playground/request`}
      />
    </div>
  );
}
