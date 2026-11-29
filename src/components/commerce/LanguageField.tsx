import { REPORT_LANGUAGES } from "@/lib/payments/order-input";

/**
 * The report's language on /report/buy (migration 0021). Spanish comes with the
 * English report, never instead of it: the English copy governs if the two
 * differ (Climate Home Inspection D74). The server checks the same choices.
 */
const LABEL: Record<(typeof REPORT_LANGUAGES)[number], { t: string; es?: string }> = {
  en: { t: "English" },
  es: { t: "English and Spanish", es: "Inglés y español" },
};

export function LanguageField() {
  return (
    <fieldset className="buy-facts" aria-describedby="b-lang-hint">
      <legend className="label">Report language</legend>
      <div className="buy-lang">
        {REPORT_LANGUAGES.map((l, i) => (
          <label key={l} className="buy-agree">
            <input type="radio" name="language" value={l} defaultChecked={i === 0} />
            <span>
              {LABEL[l].t}
              {LABEL[l].es && (
                <>
                  {" · "}
                  <span lang="es">{LABEL[l].es}</span>
                </>
              )}
            </span>
          </label>
        ))}
      </div>
      <p id="b-lang-hint" className="buy-hint">
        The Spanish report is a translation of the English one with exactly the same numbers, at no extra cost. You get
        both, and if they ever differ the English one governs.{" "}
        <span lang="es">
          El informe en español es una traducción del informe en inglés con las mismas cifras, sin costo adicional. Recibe
          los dos; si difieren, rige el inglés.
        </span>
      </p>
    </fieldset>
  );
}
