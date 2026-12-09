"use client";

/**
 * The reader's units (Kyle, 9 Dec 2026): US units by default, metric when they pick it, remembered in this browser
 * and, when signed in, on their profile (profiles.units). Pages render US units on the server, so nothing changes
 * for most readers and static pages stay static; a reader who picked metric sees the switch as the page loads.
 *
 * How it fits together:
 *  - Every page is written and rendered in US units (src/lib/units.ts `u()` turns a metric sentence from a record
 *    or a data file into US units on the server). So the HTML, search engines and readers without JavaScript get US.
 *  - <UnitsDom> (once, in the root layout) does nothing for a US reader. For a metric reader it converts the page's
 *    text and its alt, title and aria-label words in place with convertText(), keeps the original of every text it
 *    changed, follows later changes through a MutationObserver (React re-renders, readouts that change on hover),
 *    and puts the originals back if the reader switches back to US. Inputs, code and anything marked
 *    data-units="off" are left alone. A figure printed twice, big in US units and small in metric, is marked
 *    data-units="pair" with its two parts data-u="a" and data-u="b": for a metric reader the two swap places
 *    (a difference such as "20 °F cooler" is never converted as if it were a reading).
 *  - useUnits(): the system in force, for a component that draws numbers itself (a canvas, a chart axis).
 *  - <UnitsToggle>: the °F / °C switch in the menu bar, the drawer and the footer.
 *  - <UnitsSync>: puts a signed-in reader's saved choice into this browser (account pages).
 */
import * as React from "react";
import { convertText, DEFAULT_UNITS, isUnitSystem, splitFigure, type Lang, type UnitSystem } from "@/lib/units";

const KEY = "sparc_units";
const CHANGED = "sparc-units-changed";

function read(): UnitSystem {
  try {
    const v = window.localStorage.getItem(KEY);
    return isUnitSystem(v) ? v : DEFAULT_UNITS;
  } catch {
    return DEFAULT_UNITS;
  }
}
function subscribe(on: () => void) {
  window.addEventListener("storage", on);
  window.addEventListener(CHANGED, on);
  return () => {
    window.removeEventListener("storage", on);
    window.removeEventListener(CHANGED, on);
  };
}

/** Store the choice in this browser and tell every <UText> on the page. */
export function setUnits(u: UnitSystem, save = true): void {
  try {
    window.localStorage.setItem(KEY, u);
  } catch {
    // storage refused (private window): the choice lasts this page only
  }
  window.dispatchEvent(new Event(CHANGED));
  // A signed-in reader keeps it on their profile too; signed out this answers 401 and nothing is saved.
  if (save && /(?:^|;\s*)sb-[^=]+-auth-token/.test(document.cookie))
    fetch("/api/account/units", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ units: u }) }).catch(() => {});
}

export function useUnits(): UnitSystem {
  return React.useSyncExternalStore(subscribe, read, () => DEFAULT_UNITS);
}

/* ------------------------------------------------------------------ the page, converted in place for metric */
const SKIP = "script,style,noscript,code,pre,textarea,input,select,option,[data-units=off],[contenteditable=true]";
const ATTRS = ["aria-label", "title", "alt"] as const;

/** Convert a run of sibling text nodes as one string (React splits "{n} °F" into two nodes). */
class Converter {
  private orig = new WeakMap<Node, string>();
  private wrote = new WeakMap<Node, string>();
  private attrOrig = new WeakMap<Element, Map<string, string>>();
  private touched = new Set<Node | Element>();
  constructor(private lang: Lang) {}

  private skip(el: Element | null): boolean {
    return !el || !!el.closest(SKIP);
  }
  /** The text React (or the page) meant this node to hold. */
  private source(t: Text): string {
    const w = this.wrote.get(t);
    if (w !== undefined && t.data !== w) this.orig.set(t, t.data);   // changed since we wrote it: the page's new text
    return this.orig.get(t) ?? t.data;
  }
  private run(nodes: Text[]) {
    const src = nodes.map((t) => this.source(t));
    const joined = src.join("");
    if (!/\d/.test(joined)) return;
    const out = convertText(joined, "metric", this.lang);
    if (out === joined) return;
    nodes.forEach((t, i) => {
      if (!this.orig.has(t)) this.orig.set(t, src[i]);
      const v = i === 0 ? out : "";
      this.wrote.set(t, v);
      if (t.data !== v) t.data = v;
      this.touched.add(t);
    });
  }
  /** Swap a figure's big US reading with its small metric one. Returns false when there is no pair to swap. */
  private pair(el: Element): boolean {
    const a = el.querySelector<HTMLElement>("[data-u=a]");
    const b = el.querySelector<HTMLElement>("[data-u=b]");
    if (!a || !b) return false;
    const sa = this.pairOrig.get(a) ?? a.textContent ?? "";
    const sb = this.pairOrig.get(b) ?? b.textContent ?? "";
    if (!/\d/.test(sb) || convertText(sb, "us", this.lang) === sb) return true;   // the small one is not metric
    if (a.textContent === sb) return true;
    this.pairOrig.set(a, sa);
    this.pairOrig.set(b, sb);
    a.textContent = sb;
    b.textContent = sa;
    this.touched.add(a);
    this.touched.add(b);
    return true;
  }
  private pairOrig = new WeakMap<Element, string>();

  element(el: Element) {
    if (this.skip(el)) return;
    const host = el.closest("[data-units=pair]");
    if (host && this.pair(host)) return;   // a big figure with no small one is converted like any text
    for (const a of ATTRS) {
      const v = el.getAttribute(a);
      if (!v || !/\d/.test(v)) continue;
      const m = this.attrOrig.get(el) ?? new Map<string, string>();
      const base = m.has(a) && v === convertText(m.get(a)!, "metric", this.lang) ? m.get(a)! : v;
      const out = convertText(base, "metric", this.lang);
      if (out !== v) {
        m.set(a, base);
        this.attrOrig.set(el, m);
        el.setAttribute(a, out);
        this.touched.add(el);
      }
    }
    let group: Text[] = [];
    const flush = () => {
      if (group.length) this.run(group);
      group = [];
    };
    for (const c of Array.from(el.childNodes)) {
      if (c.nodeType === Node.TEXT_NODE) group.push(c as Text);
      else if (c.nodeType === Node.COMMENT_NODE) continue;   // React's text separators
      else {
        flush();
        if (c.nodeType === Node.ELEMENT_NODE) this.element(c as Element);
      }
    }
    flush();
  }
  /** Put every original back (the reader switched to US). */
  restore() {
    for (const n of this.touched) {
      if (n.nodeType === Node.TEXT_NODE) {
        const t = n as Text;
        const o = this.orig.get(t);
        if (o !== undefined && t.data === this.wrote.get(t)) t.data = o;
      } else {
        const el = n as Element;
        const p = this.pairOrig.get(el);
        if (p !== undefined) el.textContent = p;
        for (const [a, o] of this.attrOrig.get(el) ?? []) el.setAttribute(a, o);
      }
    }
    this.touched.clear();
  }
}

/** Mounted once in the root layout: converts the page to metric for a reader who chose it. */
export function UnitsDom() {
  const u = useUnits();
  React.useEffect(() => {
    if (u !== "metric") return;
    const lang: Lang = document.documentElement.lang?.startsWith("es") || location.pathname.startsWith("/es") ? "es" : "en";
    const conv = new Converter(lang);
    let busy = false;
    const pending = new Set<Element>();
    const tick = () => {
      busy = true;
      for (const el of pending) if (el.isConnected) conv.element(el);
      pending.clear();
      obs.takeRecords();   // our own writes
      busy = false;
    };
    let raf = 0;
    const obs = new MutationObserver((recs) => {
      if (busy) return;
      for (const r of recs) {
        const el = r.type === "attributes" ? (r.target as Element) : r.target.nodeType === Node.TEXT_NODE ? r.target.parentElement : (r.target as Element);
        if (el) pending.add(el);
      }
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(tick);
    });
    busy = true;
    conv.element(document.body);
    busy = false;
    obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] });
    return () => {
      obs.disconnect();
      cancelAnimationFrame(raf);
      conv.restore();
    };
  }, [u]);
  return null;
}

/** A signed-in reader's saved choice, put into this browser (account pages). */
export function UnitsSync({ value }: { value: UnitSystem }) {
  React.useEffect(() => {
    if (read() !== value) setUnits(value, false);
  }, [value]);
  return null;
}

const LABEL = {
  en: { group: "Units", us: "US units: °F, inches, feet, mph", metric: "Metric units: °C, cm, meters, km/h" },
  es: { group: "Unidades", us: "Unidades de EE. UU.: °F, pulgadas, pies, mph", metric: "Unidades métricas: °C, cm, metros, km/h" },
};

/** The °F / °C switch. Two buttons, the current one pressed. */
export function UnitsToggle({ lang = "en", className }: { lang?: Lang; className?: string }) {
  const u = useUnits();
  const L = LABEL[lang];
  return (
    <div className={`units-toggle${className ? ` ${className}` : ""}`} role="group" aria-label={L.group}>
      {(["us", "metric"] as const).map((s) => (
        <button key={s} type="button" aria-pressed={u === s} title={L[s]} aria-label={L[s]} onClick={() => setUnits(s)}>
          {s === "us" ? "°F" : "°C"}
        </button>
      ))}
    </div>
  );
}

/** A big number with its unit in a smaller span ("72" + "°F"), in the reader's units. */
export function SplitBig({ big, unit, className, lang = "en" }: { big: string; unit?: string; className?: string; lang?: Lang }) {
  const [b, r] = splitFigure(big, unit ?? "", useUnits(), lang);
  return (
    <div className={className} data-units="off">
      {b}
      {r && <span> {r}</span>}
    </div>
  );
}
