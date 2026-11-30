import { MODEL_LIMIT } from "@/lib/copy/marketing";

/**
 * The paid report's core limit (MODEL_LIMIT in src/lib/copy/marketing.ts), set
 * beside the claim it qualifies: the sales pages, the order pages above the
 * button. Body type, never small print (legal pack, second pass, Q11).
 */
export function ModelLimit({ text = MODEL_LIMIT, lang }: { text?: string; lang?: "en" | "es" }) {
  return (
    <p className="model-limit" lang={lang}>
      {text}
    </p>
  );
}
