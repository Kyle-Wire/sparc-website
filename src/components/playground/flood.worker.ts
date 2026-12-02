/// <reference lib="webworker" />
// Runs the sample lot's flood model off the page's main thread (src/lib/playground/fields.ts).
import { floodRun, type StormId } from "@/lib/playground/fields";
import { samplePlan, type Sketch } from "@/lib/playground/sketch";

const plan = samplePlan();
self.onmessage = (e: MessageEvent<{ tag: string; sketch: Sketch; storm: StormId }>) => {
  const { tag, sketch, storm } = e.data;
  const result = floodRun(plan, sketch, storm);
  (self as unknown as Worker).postMessage({ tag, result }, [result.peak.buffer, result.wetSec.buffer]);
};
