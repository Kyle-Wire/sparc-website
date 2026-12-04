// Where each model stands: one calm line per hazard from the test ledger
// (src/lib/test-ledger.ts). What it was tested against, the latest decided
// result with its date and mark, and the plain evidence level. The history,
// misses included, is the dated PDF linked underneath.
import { HAZARD_LINES, LEDGER, VERDICT_LABEL, hazardLine, type HazardLine } from "@/lib/test-ledger";
import type { EngineId } from "@/lib/engines";

function Line({ h }: { h: HazardLine }) {
  const lt = h.latest;
  return (
    <div className="hs-row" data-hazard={h.id}>
      <div className="hs-name">
        <strong>{h.hazard}</strong>
        <span>{h.name}</span>
      </div>
      <dl className="hs-facts">
        <dt>Tested against</dt>
        <dd>{h.tested_against.charAt(0).toUpperCase() + h.tested_against.slice(1)}.</dd>
        {lt && (
          <>
            <dt>Latest result</dt>
            <dd>
              <time dateTime={lt.date}>{lt.date_words}</time>: {lt.test}.{" "}
              <span className="hs-verdict" data-verdict={lt.verdict}>{VERDICT_LABEL[lt.verdict]}</span> {lt.result}.{" "}
              <small>Mark, fixed before the run: {lt.gate}.</small>
            </dd>
          </>
        )}
        <dt>Evidence level</dt>
        <dd>{h.level.words}.</dd>
      </dl>
    </div>
  );
}

export function HazardStatus() {
  return (
    <div className="hs">
      {HAZARD_LINES.map((h) => (
        <Line key={h.id} h={h} />
      ))}
      <p className="hs-foot">
        As of {LEDGER.as_of_words}. Every registered test and every result it has had, misses included, is in the{" "}
        <a href={LEDGER.pdf} download>
          dated test history (PDF)
        </a>
        . It is rebuilt from our test ledger whenever a result lands.
      </p>
    </div>
  );
}

/** One quiet line for a model page. */
export function LatestTestLine({ id }: { id: EngineId }) {
  const h = hazardLine(id);
  if (!h?.latest) return null;
  return (
    <>
      Latest test, {h.latest.date_words}: {h.latest.test}, {VERDICT_LABEL[h.latest.verdict]}. Evidence level: {h.level.words.toLowerCase()}.{" "}
    </>
  );
}
