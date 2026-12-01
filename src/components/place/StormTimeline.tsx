/**
 * One dot per storm: when it was (across) and how strong (up). A shaded band
 * marks years whose record is thinner, with the reason written on the band, so
 * a gap in the dots is never mistaken for a quiet stretch.
 *
 * Pure SVG, drawn on the server. Colours are the strength classes of
 * src/lib/place/intensity.ts, so a dot matches its line on the map.
 */

export interface TimelineDot {
  year: number;
  /** Row, 0 at the bottom. */
  level: number;
  color: string;
  title: string;
}

export function StormTimeline({
  dots,
  levels,
  from,
  to,
  band,
  label,
}: {
  dots: TimelineDot[];
  /** Row names from the bottom up. */
  levels: string[];
  from: number;
  to: number;
  /** A stretch of years to shade, with the words that say why. */
  band?: { from: number; to: number; words: string };
  /** What the chart shows, for screen readers and the caption. */
  label: string;
}) {
  const W = 560;
  const rowH = 18;
  const left = 92;
  const right = 8;
  const top = 6;
  const H = top + rowH * levels.length + 22;
  const x = (y: number) => left + ((y - from) / Math.max(to - from, 1)) * (W - left - right);
  const yOf = (lvl: number) => top + rowH * (levels.length - 1 - lvl) + rowH / 2;
  const ticks: number[] = [];
  const step = to - from > 90 ? 25 : to - from > 40 ? 20 : 10;
  for (let t = Math.ceil(from / step) * step; t <= to; t += step) ticks.push(t);

  // Several storms in one year at one level sit side by side, not on top of each other.
  const seen = new Map<string, number>();
  const placed = dots.map((d) => {
    const k = `${d.year}:${d.level}`;
    const n = seen.get(k) ?? 0;
    seen.set(k, n + 1);
    return { ...d, dx: n * 3 };
  });

  return (
    <figure className="mk-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        {band && band.to > from && (
          <g>
            <rect x={x(Math.max(band.from, from))} y={top} width={x(Math.min(band.to, to)) - x(Math.max(band.from, from))} height={rowH * levels.length} fill="var(--paper-2)" />
            <text x={x(Math.max(band.from, from)) + 4} y={top + 11} fontSize="10" fill="var(--ink-2)">
              {band.words}
            </text>
          </g>
        )}
        {levels.map((name, i) => (
          <g key={name}>
            <line x1={left} x2={W - right} y1={yOf(i)} y2={yOf(i)} stroke="var(--line)" strokeWidth="0.6" />
            <text x={left - 6} y={yOf(i) + 3.5} fontSize="10.5" textAnchor="end" fill="var(--ink-2)">
              {name}
            </text>
          </g>
        ))}
        {ticks.map((t) => (
          <text key={t} x={x(t)} y={H - 6} fontSize="10.5" textAnchor="middle" fill="var(--muted)">
            {t}
          </text>
        ))}
        {placed.map((d, i) => (
          <circle key={i} cx={x(d.year) + d.dx} cy={yOf(d.level)} r="4" fill={d.color} stroke="var(--ink)" strokeWidth="0.6">
            <title>{d.title}</title>
          </circle>
        ))}
      </svg>
      <figcaption className="mk-unit">{label}</figcaption>
    </figure>
  );
}
