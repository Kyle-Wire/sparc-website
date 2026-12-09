"use client";

import type { Forecast } from "@/lib/live/parse";
import { useUnits } from "@/components/system/Units";

const W = 760, H = 170, L = 44, R = 16, T = 14, B = 26;

function hourLabel(t: number, tz: string | null): string {
  const d = new Date(t);
  const h = d.toLocaleString("en-US", { timeZone: tz ?? "America/New_York", hour: "numeric" });
  return h === "12 AM" ? d.toLocaleString("en-US", { timeZone: tz ?? "America/New_York", weekday: "short" }) : h;
}

function axisTicks(lo: number, hi: number, n = 4): number[] {
  const step = [1, 2, 5, 10, 20, 25, 50].find((s) => (hi - lo) / s <= n) ?? 100;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) out.push(v);
  return out;
}

type FrameProps = {
  ticks: number[];
  y: (v: number) => number;
  x: (t: number) => number;
  ticksX: number[];
  t0: number;
  tz: string | null;
  label: string;
  aria: string;
  children: React.ReactNode;
};

function Frame({ ticks, y, x, ticksX, t0, tz, label, aria, children }: FrameProps) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={aria} style={{ display: "block", minWidth: 560 }}>
      {ticks.map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--line)" />
          <text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">{v}</text>
        </g>
      ))}
      <text x={L} y={10} fontSize="11" fill="var(--muted)">{label}</text>
      {ticksX.map((t) => (
        <text key={t} x={x(t)} y={H - 8} fontSize="11" fill="var(--muted)" textAnchor="start">{t === t0 ? "Now" : hourLabel(t, tz)}</text>
      ))}
      {children}
    </svg>
  );
}

/**
 * The next 48 hours for the house's area, as two plain charts with their own
 * units: what it feels like outside (°F, with the air beside it), and rain (in)
 * with gusts (mph). Hours with no forecast are left as gaps, never joined across.
 * A reader who chose metric gets °C, mm and km/h (the NWS feed itself is in US units).
 */
export function LiveChart({ f: raw, tz }: { f: Forecast; tz: string | null }) {
  const metric = useUnits() === "metric";
  const c = (v: number | null) => (v == null ? v : metric ? ((v - 32) * 5) / 9 : v);
  const f: Forecast = metric
    ? {
        ...raw,
        hours: raw.hours.map((h) => ({ ...h, airF: c(h.airF), feelsF: c(h.feelsF), gustMph: h.gustMph == null ? h.gustMph : h.gustMph * 1.609344 })),
        rain: raw.rain.map((b) => ({ ...b, inches: b.inches * 25.4 })),
      }
    : raw;
  const U = metric ? { t: "°C", g: "gusts, km/h", r: "mm", rWords: "rain (bars, mm per block)", d: 1 } : { t: "°F", g: "gusts, mph", r: "in", rWords: "rain (bars, inches per block)", d: 2 };
  const hrs = f.hours;
  if (!hrs.length) return null;
  const t0 = hrs[0].t, t1 = hrs[hrs.length - 1].t + 3_600_000;
  const x = (t: number) => L + ((t - t0) / (t1 - t0)) * (W - L - R);
  const ticksX = hrs.filter((h, i) => i % 6 === 0).map((h) => h.t);

  const temps = hrs.flatMap((h) => [h.airF, h.feelsF]).filter((v): v is number => v != null);
  const lo = Math.floor((Math.min(...temps) - 3) / 5) * 5, hi = Math.ceil((Math.max(...temps) + 3) / 5) * 5;
  const yT = (v: number) => T + (1 - (v - lo) / (hi - lo || 1)) * (H - T - B);
  const path = (k: "airF" | "feelsF", y: (v: number) => number) => {
    let d = "", pen = false;
    for (const h of hrs) {
      const v = h[k];
      if (v == null) { pen = false; continue; }
      d += `${pen ? "L" : "M"}${x(h.t + 1_800_000).toFixed(1)},${y(v).toFixed(1)}`;
      pen = true;
    }
    return d;
  };
  const gaps = hrs.filter((h) => h.feelsF == null).length;

  const maxRain = Math.max(metric ? 2.5 : 0.1, ...f.rain.map((b) => b.inches / b.hours * 6));
  const gusts = hrs.map((h) => h.gustMph).filter((v): v is number => v != null);
  const gHi = Math.max(20, Math.ceil((Math.max(0, ...gusts) + 5) / 10) * 10);
  const yG = (v: number) => T + (1 - v / gHi) * (H - T - B);
  const yR = (v: number) => (H - B) - (v / maxRain) * (H - T - B) * 0.9;

  return (
    <div style={{ display: "grid", gap: 14, overflowX: "auto" }} data-units="off">
      <Frame ticks={axisTicks(lo, hi)} y={yT} x={x} ticksX={ticksX} t0={t0} tz={tz} label={U.t} aria="Feels-like and air temperature over the next 48 hours">
        <path d={path("airF", yT)} fill="none" stroke="var(--muted)" strokeWidth="1.5" strokeDasharray="4 3" />
        <path d={path("feelsF", yT)} fill="none" stroke="var(--heat)" strokeWidth="2.5" />
        <text x={W - R} y={T + 10} textAnchor="end" fontSize="11" fill="var(--heat)">feels like</text>
        <text x={W - R} y={T + 24} textAnchor="end" fontSize="11" fill="var(--muted)">air (dashed)</text>
      </Frame>
      {gaps > 0 && <p className="mono lv-src">The forecast leaves {gaps} of these 48 hours blank; the line breaks there.</p>}
      <Frame ticks={axisTicks(0, gHi)} y={yG} x={x} ticksX={ticksX} t0={t0} tz={tz} label={U.g} aria="Rain and wind gusts over the next 48 hours">
        {f.rain.filter((b) => b.inches > 0).map((b) => {
          const a = x(Math.max(t0, b.t)), z = x(Math.min(t1, b.t + b.hours * 3_600_000));
          const top = yR((b.inches / b.hours) * 6);
          return (
            <g key={b.t}>
              <rect x={a + 1} y={top} width={Math.max(2, z - a - 2)} height={H - B - top} fill="var(--flood)" opacity=".35" />
              <text x={(a + z) / 2} y={top - 4} textAnchor="middle" fontSize="11" fill="var(--flood)">{b.inches.toFixed(U.d)} {U.r}</text>
            </g>
          );
        })}
        <path
          d={hrs.reduce((d, h) => (h.gustMph == null ? d : d + `${d ? "L" : "M"}${x(h.t + 1_800_000).toFixed(1)},${yG(h.gustMph).toFixed(1)}`), "")}
          fill="none" stroke="var(--wind)" strokeWidth="2"
        />
        <text x={W - R} y={T + 10} textAnchor="end" fontSize="11" fill="var(--wind)">gusts</text>
        <text x={W - R} y={T + 24} textAnchor="end" fontSize="11" fill="var(--flood)">{U.rWords}</text>
      </Frame>
    </div>
  );
}
