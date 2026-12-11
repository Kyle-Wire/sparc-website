import Link from "next/link";
import Image from "next/image";
import type { Route } from "next";
import * as React from "react";
import { COMPANY, FOOT_NOTICE, TAGLINE_LONG, COPYRIGHT_YEAR, OFFICE_CITY, OFFICE_STATE } from "@/lib/brand";
import { NavUserStatus } from "./NavUserStatus";
import { MobileNav } from "./MobileNav";
import { NavModels } from "./NavModels";
import { MODEL_PAGES } from "@/lib/model-pages";
import { UnitsToggle } from "@/components/system/Units";

export type NavKey = "home" | "how" | "places" | "models" | "storm" | "example" | "whatif" | "pricing" | "about" | "contact" | "account";

// The menu bar, agreed with Kyle on 25 Nov 2026 (sitemap v2): How it works is
// the landing page, the map is "Look up a home", Models opens a dropdown of
// every model (NavModels), and the same bar sits on the map. "Your places"
// moved to the footer and the map's own panel.
const NAV_BEFORE: { href: Route; label: string; key: NavKey }[] = [
  { href: "/", label: "How it works", key: "how" },
  { href: "/map", label: "Look up a home", key: "home" },
];
// Kyle, 2 Dec 2026: "Models - Field Kit - What If - Field Station - Pricing -
// About". Field Kit opens the worked example (/example), the whole Field Kit
// on one sample block; What If is the sample playground on its own page.
const NAV_AFTER: { href: Route; label: string; key: NavKey }[] = [
  { href: "/example", label: "Field Kit", key: "example" },
  { href: "/field-station" as Route, label: "Field Station", key: "storm" },
  { href: "/what-if" as Route, label: "What If", key: "whatif" },
  { href: "/pricing", label: "Pricing", key: "pricing" },
  { href: "/about", label: "About", key: "about" },
];
const DRAWER_TOP: { href: Route; label: string }[] = NAV_BEFORE;
const DRAWER_MODELS: { href: Route; label: string }[] = [
  { href: "/models", label: "All the models" },
  ...MODEL_PAGES.map((m) => ({ href: `/models/${m.slug}` as Route, label: `${m.name} · ${m.slug === "bristlecone" ? "the checker" : m.hazard.toLowerCase()}` })),
];
const DRAWER_BOTTOM: { href: Route; label: string }[] = [...NAV_AFTER, { href: "/acorn", label: "Acorn sensor · coming soon" }, { href: "/contact", label: "Contact" }];

// Native aspect ratio of public/sparclabs-logo.png is 3300x2550 ≈ 1.294:1
const LOGO_ASPECT = 3300 / 2550;

function LogoLockup({ height = 56 }: { height?: number }) {
  const width = Math.round(height * LOGO_ASPECT);
  return (
    <Image
      src="/sparclabs-logo.png"
      alt={`${COMPANY} — home`}
      width={width}
      height={height}
      priority
      style={{ height, width: "auto", display: "block" }}
    />
  );
}

// The language link (29 Nov 2026): Spanish has its own landing page and sample report at /es. The link is written in
// the language it leads to, with lang and hrefLang, so a screen reader says it in the right voice (WCAG 3.1.2).
// 30 Nov 2026 (Kyle: the language link stacked above the account button "just looks a bit odd"): on a
// wide screen it is a quiet pill the same height as the button, centred beside it; below 1100 px it moves
// into the menu drawer, so the bar holds only the logo, "Get a report" and the menu button.
// `alt` is the same page in the other language, where one exists (e.g. /field-station and /es/field-station).
function LanguageLink({ lang, alt }: { lang: "en" | "es"; alt?: Route }) {
  return lang === "es" ? (
    <Link href={alt ?? "/"} lang="en" hrefLang="en" className="lang-link">English</Link>
  ) : (
    <Link href={alt ?? ("/es" as Route)} lang="es" hrefLang="es" className="lang-link">Español</Link>
  );
}

export function Nav({ active, lang = "en", alt }: { active?: NavKey; lang?: "en" | "es"; alt?: Route }) {
  return (
    <header className="nav">
      <a className="skip-link" href="#main">{lang === "es" ? "Saltar al contenido" : "Skip to content"}</a>
      <div className="nav-inner">
        <Link className="nav-logo" href="/" aria-label={`${COMPANY} — home`}>
          <span className="hide-mobile"><LogoLockup height={56} /></span>
          <span className="show-mobile"><LogoLockup height={36} /></span>
        </Link>
        <nav className="nav-links" aria-label="Site">
          {NAV_BEFORE.map((l) => (
            <Link key={l.key} href={l.href} className={active === l.key ? "active" : ""}>
              {l.label}
            </Link>
          ))}
          <NavModels active={active === "models"} />
          {NAV_AFTER.map((l) => (
            <Link key={l.key} href={l.href} className={active === l.key ? "active" : ""}>
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="nav-cta nav-cta-desk">
          <UnitsToggle lang={lang} />
          <LanguageLink lang={lang} alt={alt} />
          <NavUserStatus />
        </div>
        <div className="nav-cta nav-cta-mob">
          <Link href="/start" className="btn btn-accent btn-sm nav-get">
            Get a report
          </Link>
          <MobileNav
            links={DRAWER_TOP}
            groups={[{ head: "Models", links: DRAWER_MODELS }]}
            extraLinks={DRAWER_BOTTOM}
            langLink={lang === "es" ? { href: alt ?? "/", label: "English", lang: "en" } : { href: alt ?? ("/es" as Route), label: "Español", lang: "es" }}
          />
        </div>
      </div>
      <div className="ramp-strip" aria-hidden />
    </header>
  );
}

// The footer (30 Nov 2026, Kyle: "the site list is long ... its height is large"). The one long "The site"
// column became four short ones of four or five links, and the legal links moved to the bottom line, so the
// footer is about half its old height on a wide screen and a third shorter on a phone. Every link it had is
// still here.
const FOOT_COLS: { head: string; links: { href: Route; label: string }[] }[] = [
  {
    head: "Your home",
    links: [
      { href: "/map", label: "Look up a home" },
      { href: "/places", label: "Your places" },
      { href: "/example", label: "The Field Kit, worked through" },
      { href: "/what-if" as Route, label: "What If" },
      { href: "/pricing", label: "Pricing" },
      { href: "/field-station", label: "Field Station" },
    ],
  },
  {
    head: "How it works",
    links: [
      { href: "/", label: "How it works" },
      { href: "/models", label: "The models" },
      { href: "/how-we-test", label: "Methods and tests" },
      { href: "/data", label: "Data sources" },
      { href: "/glossary", label: "Plain glossary" },
    ],
  },
  {
    head: "Help",
    links: [
      { href: "/faq", label: "Questions" },
      { href: "/next-steps", label: "After your report" },
      { href: "/partners", label: "For agents and inspectors" },
      { href: "/for" as Route, label: "Who it's for" },
      { href: "/free-scores" as Route, label: "Free scores vs this report" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    head: "Company",
    links: [
      { href: "/about", label: "About" },
      { href: "/about#principles" as Route, label: "Principles" },
      { href: "/acorn", label: "Acorn sensor" },
    ],
  },
];

export function Footer({ lang = "en" }: { lang?: "en" | "es" }) {
  return (
    <footer aria-label="Site footer">
      <div className="wrap">
        <div className="foot-grid">
          <div className="foot-brand">
            <Link className="nav-logo" href="/" aria-label={`${COMPANY} — home`}>
              <LogoLockup height={32} />
            </Link>
            <p className="foot-tag">{TAGLINE_LONG}</p>
            {lang !== "es" && <p className="foot-tag foot-notice">{FOOT_NOTICE}</p>}
            {lang === "es" ? (
              <Link href="/" lang="en" hrefLang="en" className="lang-link foot-lang">English</Link>
            ) : (
              <Link href={"/es" as Route} lang="es" hrefLang="es" className="lang-link foot-lang">En español</Link>
            )}
            <div className="foot-units">
              <span>{lang === "es" ? "Unidades" : "Units"}</span>
              <UnitsToggle lang={lang} />
            </div>
          </div>
          {FOOT_COLS.map((c) => (
            <nav key={c.head} aria-label={c.head}>
              <h2 className="foot-h">{c.head}</h2>
              {c.links.map((l) => (
                <Link key={l.label} href={l.href}>{l.label}</Link>
              ))}
            </nav>
          ))}
        </div>
        <div className="foot-bottom">
          <span>© {COPYRIGHT_YEAR} {COMPANY.toUpperCase()} · {OFFICE_CITY} · {OFFICE_STATE}</span>
          <nav className="foot-legal" aria-label="Legal">
            <Link href="/privacy">Privacy</Link>
            <Link href={{ pathname: "/privacy", hash: "cookies" }}>Cookies</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/refunds">Refunds</Link>
            <Link href="/data-use">Data use</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
