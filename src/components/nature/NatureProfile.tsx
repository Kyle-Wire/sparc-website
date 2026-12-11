import type { NatureProfile as Profile, Part } from "@/lib/nature/types";
import { fmt, headline, signed, standing } from "@/lib/nature/view";
import "@/components/house/house.css";
import "./nature.css";

const STATUS: Record<Part["status"], string> = { measured: "measured", owner: "yours to tell us", pending: "not computed yet" };
const STAND = { above: "above typical", typical: "typical for the block", below: "below typical", none: "" } as const;

/** Where the value sits on the block's range: a track with the middle half shaded and a tick for this area. */
function Range({ p }: { p: Part }) {
  if (p.value === null || !p.typical) return null;
  const { low, high, median } = p.typical;
  const lo = Math.min(low, p.value, 0);
  const hi = Math.max(high, p.value) * 1.15 || 1;
  const x = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`;
  return (
    <div className="nt-range" role="img" aria-label={`This area ${fmt(p.value, p.unit)}; the block's middle half runs ${fmt(low, p.unit)} to ${fmt(high, p.unit)}.`}>
      <span className="nt-band" style={{ left: x(low), width: `calc(${x(high)} - ${x(low)})` }} />
      <span className="nt-med" style={{ left: x(median) }} />
      <span className="nt-tick" style={{ left: x(p.value) }} />
    </div>
  );
}

function PartCard({ p }: { p: Part }) {
  const s = standing(p);
  return (
    <article className="hx-card nt-part" data-status={p.status}>
      <div className="nt-part-head">
        <h3>{p.name}</h3>
        <span className={`nt-chip ${p.status}`}>{STATUS[p.status]}</span>
      </div>
      <div className="nt-v">{p.value === null ? "—" : fmt(p.value, p.unit)}</div>
      {s !== "none" && p.typical && (
        <div className="nt-typ">
          <b data-s={s}>{STAND[s]}</b> · block&apos;s middle half {fmt(p.typical.low, p.unit)} to {fmt(p.typical.high, p.unit)}
        </div>
      )}
      <Range p={p} />
      <p>{p.what.charAt(0).toUpperCase() + p.what.slice(1)}.</p>
      {p.detail && (
        <ul className="nt-detail">
          {p.detail.map((d) => (
            <li key={d.label}>
              <span>{d.label}</span>
              <b>{typeof d.value === "number" ? fmt(d.value, d.unit ?? "") : d.value}</b>
            </li>
          ))}
        </ul>
      )}
      <details>
        <summary>How we know, and what it can&apos;t see</summary>
        <p>{p.method}</p>
        <p>{p.limits}</p>
        <p className="nt-src">{p.sources.join(" · ")}</p>
      </details>
    </article>
  );
}

/**
 * "Nature on the lot": six measured parts, each in its own unit beside the
 * block's typical range, and never one blended score (Kyle, 9 Dec 2026). Every
 * number comes from the profile file; the page types none.
 */
export function NatureProfile({ profile, sample }: { profile: Profile; sample: boolean }) {
  const h = headline(profile);
  const partName = (id: string) => profile.parts.find((p) => p.id === id);
  return (
    <div className="nt">
      <header className="nt-top">
        <div className="kicker">Nature on the lot · {profile.label}</div>
        <h2>How this piece of ground lives alongside plants and wildlife.</h2>
        <p>
          Six parts, each measured in its own unit and set beside the rest of the block. There is no single score: a blended number would
          hide the trade-offs, and a meadow that helps bees can be fuel in fire country. {h.text}
        </p>
        <p className="nt-sub">
          {sample ? "Shown for " : "Measured over "}
          {profile.area.describe}. Compared with {profile.compared_with}.
        </p>
      </header>

      {profile.maps.map((m) => (
        <figure key={m.id} className="hx-card nt-map">
          <figcaption>
            <div className="kicker">{m.title}</div>
          </figcaption>
          {/* Buyer maps come as signed links, so this stays a plain img. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={m.image} width={m.width} height={m.height} alt={m.alt} loading="lazy" decoding="async" />
          <ul className="nt-legend">
            {m.legend.map((l) => (
              <li key={l.label}>
                <i style={{ background: l.colour }} aria-hidden />
                {l.label}
              </li>
            ))}
          </ul>
          <p>{m.note}</p>
        </figure>
      ))}

      <section aria-labelledby="nt-parts">
        <h3 id="nt-parts" className="kicker">The six parts</h3>
        <div className="nt-grid">
          {profile.parts.map((p) => (
            <PartCard key={p.id} p={p} />
          ))}
        </div>
      </section>

      <section className="hx-card" aria-labelledby="nt-whatif">
        <div className="kicker" id="nt-whatif">What would change it</div>
        <p>Each change is run through the same measurements, and shown beside heat, rain and fire so a gain in one place can&apos;t hide a cost in another.</p>
        <div className="nt-scroll">
          <table className="hx-table">
            <thead>
              <tr>
                <th>Change</th>
                <th>Nature parts</th>
                <th>Heat</th>
                <th>Rain</th>
                <th>Fire</th>
              </tr>
            </thead>
            <tbody>
              {profile.whatif.map((w) => (
                <tr key={w.id}>
                  <td>
                    <b>{w.change}</b>
                    {w.conflict && <div className="nt-conflict">Trade-off: {w.conflict}</div>}
                  </td>
                  <td>
                    {Object.entries(w.effects).map(([id, v]) => {
                      const part = partName(id);
                      return part ? (
                        <div key={id}>
                          {part.name}: {signed(v as number, part.unit === "%" ? "points" : part.unit)}
                        </div>
                      ) : null;
                    })}
                  </td>
                  <td>{w.heat}</td>
                  <td>{w.rain}</td>
                  <td>{w.fire}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {profile.classifier && (
        <section className="hx-card nt-proof" aria-labelledby="nt-proof">
          <div className="kicker" id="nt-proof">How good is the map</div>
          <p>
            The land-cover map is drawn by {profile.classifier.name}. On blocks it never saw in training it agrees with the lidar-based labels on{" "}
            <b>{Math.round(profile.classifier.held_out_agreement * 100)}%</b> of cells; a plain greenness rule gets{" "}
            {Math.round(profile.classifier.baseline_agreement * 100)}%. {profile.classifier.note}
          </p>
          {profile.heights && (
            <p>
              Heights on <b>{Math.round(profile.heights.share_of_area_with_lidar_heights)}%</b> of this area are measured by {profile.heights.source} (
              {profile.heights.lidar_year}); the photo is from {profile.heights.photo_year}. {profile.heights.note}
            </p>
          )}
        </section>
      )}

      <footer className="nt-credits">
        {profile.credits.map((c) => (
          <span key={c}>{c}</span>
        ))}
        <span>Built {profile.built}. A screening view from open aerial photos, not a field survey.</span>
      </footer>
    </div>
  );
}
