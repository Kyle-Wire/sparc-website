"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import type { Route } from "next";
import { UnitsToggle } from "@/components/system/Units";

type Item = { href: Route; label: string };

export function MobileNav({
  links,
  groups,
  extraLinks,
  langLink,
}: {
  links: Item[];
  groups?: { head: string; links: Item[] }[];
  extraLinks?: Item[];
  langLink?: Item & { lang: "en" | "es" };
}) {
  const [open, setOpen] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);
  const closeBtnRef = React.useRef<HTMLButtonElement>(null);
  const openBtnRef = React.useRef<HTMLButtonElement>(null);

  const close = React.useCallback(() => setOpen(false), []);

  // The drawer portals into document.body, which does not exist during SSR; render it only after mount.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  React.useEffect(() => { setMounted(true); }, []);

  React.useEffect(() => {
    if (!open) return;
    const openBtn = openBtnRef.current;
    document.body.classList.add("no-scroll");
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    closeBtnRef.current?.focus();
    return () => {
      document.body.classList.remove("no-scroll");
      document.removeEventListener("keydown", onKey);
      openBtn?.focus();
    };
  }, [open]);

  const drawer = (
    <>
      <div
        className={`drawer-backdrop${open ? " open" : ""}`}
        onClick={close}
        aria-hidden
      />
      <aside
        id="mobile-drawer"
        className={`drawer${open ? " open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label="Site menu"
        aria-hidden={!open}
        inert={!open}
      >
        <div className="drawer-head">
          <span className="kicker">Menu</span>
          <UnitsToggle lang={langLink?.lang === "en" ? "es" : "en"} />
          {langLink && (
            <Link href={langLink.href} lang={langLink.lang} hrefLang={langLink.lang} className="lang-link drawer-lang" onClick={close}>
              {langLink.label}
            </Link>
          )}
          <button
            ref={closeBtnRef}
            type="button"
            className="drawer-close"
            aria-label="Close menu"
            onClick={close}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
              <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <nav className="drawer-links" onClick={close}>
          {links.map((l) => (
            <Link key={l.href} href={l.href}>
              {l.label}
            </Link>
          ))}
          {groups?.map((g) => (
            <div key={g.head}>
              <div className="drawer-sub-head">{g.head}</div>
              <div className="drawer-sub">
                {g.links.map((l) => (
                  <Link key={l.href} href={l.href}>
                    {l.label}
                  </Link>
                ))}
              </div>
            </div>
          ))}
          {extraLinks && extraLinks.length > 0 ? (
            <>
              {extraLinks.map((l) => (
                <Link key={l.href} href={l.href}>
                  {l.label}
                </Link>
              ))}
            </>
          ) : null}
        </nav>

        <div className="drawer-divider" />

        <div className="drawer-cta">
          <Link href="/start" className="btn btn-primary" onClick={close}>
            Get a Field Kit →
          </Link>
        </div>
      </aside>
    </>
  );

  return (
    <>
      <button
        ref={openBtnRef}
        type="button"
        className="mobile-menu-btn show-tablet"
        aria-label="Open menu"
        aria-expanded={open}
        aria-controls="mobile-drawer"
        onClick={() => setOpen(true)}
      >
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
          <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
      {mounted ? createPortal(drawer, document.body) : null}
    </>
  );
}

