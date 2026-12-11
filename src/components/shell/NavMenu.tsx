"use client";

import * as React from "react";
import Link from "next/link";
import type { Route } from "next";

// A grouped dropdown in the menu bar (outside review, 10 Dec 2026: Explore, Technology, About). Same behavior as
// the Models dropdown it grew from (NavModels.tsx): opens on hover for a mouse, on click or Enter for touch and
// keyboard, closes on Escape, a click away, or leaving.

export type MenuItem = { href: Route; name: string; small?: string; line?: string; dot?: string; tone?: "all" | "dark" };
export type MenuSection = { head?: string; items: MenuItem[]; compact?: boolean };

export function NavMenu({ id, label, sections, active, wide }: { id: string; label: string; sections: MenuSection[]; active?: boolean; wide?: boolean }) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement | null>(null);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = () => {
    if (timer.current) clearTimeout(timer.current);
    setOpen(true);
  };
  const hide = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(false), 140);
  };

  React.useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div
      ref={ref}
      className={`nav-drop nav-menu${open ? " open" : ""}`}
      onMouseEnter={show}
      onMouseLeave={hide}
      onBlur={(e) => {
        if (!ref.current?.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <button type="button" className={`nav-drop-btn${active ? " active" : ""}`} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        {label}
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
          <path d="M1.5 3.5L5 7l3.5-3.5" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        </svg>
      </button>
      <div id={id} className={`nav-drop-panel nav-menu-panel${wide ? " wide" : ""}`} onClick={() => setOpen(false)}>
        {sections.map((s, i) => (
          <div key={s.head ?? i} className={`nav-menu-sec${s.compact ? " compact" : ""}`}>
            {s.head && <div className="nav-menu-head">{s.head}</div>}
            {s.items.map((m) => (
              <Link key={m.href + m.name} href={m.href} className={m.tone === "dark" ? "nav-drop-checker" : m.tone === "all" ? "nav-drop-all" : undefined}>
                <i className="nav-drop-dot" style={{ background: m.dot ?? "transparent" }} aria-hidden />
                <span className="nav-drop-name">
                  {m.name}
                  {m.small && <small>{m.small}</small>}
                </span>
                {m.line && <span className="nav-drop-line">{m.line}</span>}
              </Link>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
