import { withPage } from "@/lib/seo";
import type { Metadata } from "next";
import Link from "next/link";
import { ModelLimit } from "@/components/marketing/ModelLimit";
import { MODEL_LIMIT as MODEL_LIMIT_ES } from "@/lib/copy/marketing.es";
import Image from "next/image";
import type { Route } from "next";
import { Nav, Footer } from "@/components/shell/Shell";
import { PageHero, Section } from "@/components/marketing/page-shell";
import DATA from "@/lib/copy/samples.es.json";
import { REVIEW_STATE, UI } from "@/lib/copy/marketing.es";

// The two sample reports in Spanish (29 Nov 2026). The files are Climate Home Inspection's Spanish samples
// (tools/report/build_sample.py --lang=es: the English sample translated line by line, every number unchanged),
// copied here by scripts/samples/import-chi-samples.py --lang=es, which also writes samples.es.json. Nothing on
// this page is typed from a report. The English page is /report/sample.

const base = withPage("/es/muestra", {
  title: "Informes de muestra",
  description:
    "Dos informes reales de dos casas adosadas de Filadelfia, en español y con la dirección omitida: cada página, cada hallazgo con su rango y qué tan seguros son los hallazgos.",
});
export const metadata: Metadata = { ...base, alternates: { canonical: "/es/muestra", languages: { en: "/report/sample", es: "/es/muestra" } } };

const PLACES: Record<string, string> = {
  "a-es": "Una casa adosada en South Street, Center City",
  "b-es": "Una casa adosada en el noreste de Filadelfia",
};
const SAMPLES = DATA.samples.map((x) => ({ ...x, place: PLACES[x.id] ?? x.name }));
const LEVELS = ["Bien respaldado", "Moderadamente respaldado", "Evidencia limitada", "Información insuficiente"];

export default function MuestraPage() {
  return (
    <>
      <Nav active="example" lang="es" />
      <main id="main">
        <PageHero
          kicker="informes de muestra · casas reales · dirección omitida"
          title="Lo que recibe."
          lead="Dos informes reales de dos casas adosadas de Filadelfia, hechos con los mismos modelos y el mismo código que un informe pagado: inundación, calor, movimiento del suelo y viento, cada hallazgo con su rango, y qué tan seguros son los hallazgos, explicado una vez al final. Las direcciones se omiten y ningún mapa marca la casa."
          accent="var(--flood)"
        />

        <div className="wrap" style={{ paddingTop: 8 }}>
          <p className="lang-note">
            El informe en español es una traducción del informe en inglés, con exactamente las mismas cifras. Si las dos
            versiones difieren, rige la versión en inglés, que se entrega junto con la española.
            {REVIEW_STATE === "machine" ? ` ${UI.review}` : ""}{" "}
            <Link href="/report/sample" lang="en" hrefLang="en">
              English samples
            </Link>
          </p>
        </div>

        <Section kicker="dos casas, dos respuestas" title="Las mismas tormentas. Calles muy distintas.">
          <div className="sample-pair">
            {SAMPLES.map((x) => (
              <article key={x.id} className="sample-card">
                <a href={`#muestra-${x.id}`} className="sample-cover" aria-label={`${x.name}: leerla página por página`}>
                  <Image src={`${x.dir}/${x.id}-page-2-thumb.webp`} alt={`${x.name}, página 2: Cómo funciona su terreno, la cuadra en 3D con cuatro respuestas`} width={408} height={528} />
                </a>
                <div className="sample-body">
                  <span className="kicker">{x.name}</span>
                  <h3>{x.place}</h3>
                  <ul className="sample-answers">
                    {x.answers.map((a) => (
                      <li key={a.kick}>
                        <span>{a.kick.split(" · ").slice(1, 2).join("")}</span>
                        <strong>{a.say}</strong>
                      </li>
                    ))}
                  </ul>
                  <p className="sample-label">Las respuestas de su portada, tal como se imprimieron. {x.pages.length} páginas.</p>
                  <div className="row" style={{ marginTop: 12 }}>
                    <a href={`#muestra-${x.id}`} className="btn btn-accent">
                      Leerla página por página <span className="arrow">→</span>
                    </a>
                    <a href={x.pdf} className="btn" download>
                      Descargar el PDF
                    </a>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </Section>

        {SAMPLES.map((x, n) => (
          <Section key={x.id} sunken={n === 0} kicker={`${x.name} · ${x.pages.length} páginas`} title={x.place + "."}>
            <div id={`muestra-${x.id}`} className="sample-pages" style={{ scrollMarginTop: 96 }}>
              {x.pages.map((pg, i) => (
                <a key={i} href={`${x.dir}/${x.id}-page-${i + 1}.webp`} target="_blank" rel="noopener" className="sample-page">
                  <Image src={`${x.dir}/${x.id}-page-${i + 1}-thumb.webp`} alt={`${x.name}, página ${i + 1}: ${pg.title}`} width={408} height={528} />
                  <span>
                    {i + 1}. {pg.title}
                  </span>
                </a>
              ))}
            </div>
            <div className="row" style={{ marginTop: 20 }}>
              <a href={x.pdf} className="btn" download>
                Descargar la {x.name} en PDF
              </a>
            </div>
          </Section>
        ))}

        <Section kicker="las reglas que sigue un informe" title="Lo que dirá y lo que no dirá.">
          <div className="split-1-1" style={{ alignItems: "start" }}>
            <div className="prose">
              <p>
                Cada número de un informe sale de un registro: su fuente, su fecha, el método, la versión del motor y sus
                límites. El informe se construye con esos registros y nada más. Nadie escribe a mano una cifra, un nivel o
                una nota.
              </p>
              <p>Cada hallazgo tiene uno de cuatro niveles de evidencia, fijados por reglas según el tipo de evidencia que lo respalda, nunca según si la noticia es buena:</p>
              <ul>
                {LEVELS.map((l) => (
                  <li key={l}>
                    <strong>{l}</strong>
                  </li>
                ))}
              </ul>
            </div>
            <div className="prose">
              <p>Un informe nunca dice:</p>
              <ul>
                <li>que el agua sube por encima del primer piso, salvo que se conozca la altura del piso por un levantamiento;</li>
                <li>nada sobre el sótano ni sobre la temperatura interior;</li>
                <li>un conteo de días calurosos;</li>
                <li>una pérdida esperada, una prima de seguro o un periodo de retorno de la inversión;</li>
                <li>que un resultado se comprobó contra la realidad, salvo que se haya comparado con una medición de lo mismo en ese lugar.</li>
              </ul>
              <p>La temperatura de superficie, la temperatura del aire y el confort al aire libre son cosas distintas. Cada una tiene su propio título y nunca se promedian ni se intercambian.</p>
            </div>
          </div>
          <p className="screening-note" style={{ marginTop: 28 }}>
            <strong>Un informe de evaluación de riesgos.</strong> No es un estudio de ingeniería, una tasación, una cotización de
            seguro ni una inspección de la vivienda, y no sirve para decisiones de ingeniería.
          </p>
          <ModelLimit text={MODEL_LIMIT_ES} lang="es" />
          <div className="row" style={{ marginTop: 24 }}>
            <Link href={"/start" as Route} className="btn btn-accent">
              Pedir un informe (formulario en inglés) <span className="arrow">→</span>
            </Link>
            <Link href={"/es" as Route} className="btn">
              Cómo funciona
            </Link>
          </div>
        </Section>
      </main>
      <Footer lang="es" />
    </>
  );
}
