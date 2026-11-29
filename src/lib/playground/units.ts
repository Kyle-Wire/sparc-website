import type { Unit } from "./types";

/** US units first (house rule). Each model unit maps to the unit shown, and back. */
export const SHOWN: Record<Unit, { unit: string; f: (v: number) => number; digits: number }> = {
  m: { unit: "in", f: (v) => v / 0.0254, digits: 1 },
  cm: { unit: "in", f: (v) => v / 2.54, digits: 1 },
  mm: { unit: "in", f: (v) => v / 25.4, digits: 2 },
  c: { unit: "°F", f: (v) => (v * 9) / 5 + 32, digits: 0 },
  ms: { unit: "mph", f: (v) => v * 2.236936, digits: 0 },
};

export const show = (u: Unit, v: number) => SHOWN[u].f(v);
export const fmt = (u: Unit, v: number) => `${show(u, v).toFixed(SHOWN[u].digits)} ${SHOWN[u].unit}`;

/** Round numbers for an axis: about n steps covering [lo, hi]. */
export function ticks(lo: number, hi: number, n = 5): number[] {
  if (!(hi > lo)) return [lo];
  const raw = (hi - lo) / n;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9; v += step) out.push(Math.round(v / step) * step);
  return out;
}

export function hourLabel(h: number): string {
  const hh = ((Math.round(h) % 24) + 24) % 24;
  return hh === 0 ? "midnight" : hh === 12 ? "noon" : hh < 12 ? `${hh} AM` : `${hh - 12} PM`;
}
