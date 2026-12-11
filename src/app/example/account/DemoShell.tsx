import type { Route } from "next";
import Link from "next/link";
import { Nav, Footer } from "@/components/shell/Shell";
import { natureEnabled } from "@/lib/nature/flag";
import "@/components/house/house.css";

const TABS: { key: string; href: string; label: string }[] = [
  { key: "house", href: "/example/account", label: "Your house" },
  { key: "live", href: "/example/account/live", label: "Live now" },
  { key: "playground", href: "/example/account/playground", label: "Playground" },
  { key: "building", href: "/example/account?view=building", label: "While it’s built" },
  { key: "share", href: "/example/account?view=share", label: "Sharing" },
  { key: "profile", href: "/example/account?view=profile", label: "Profile" },
];

// Shown only while the nature profile is switched on (src/lib/nature/flag.ts).
const NATURE_TAB = { key: "nature", href: "/example/account/nature", label: "Nature" };

/** The public demo of the paid account, shown with Sample A. */
export function DemoShell({ active, children }: { active: string; children: React.ReactNode }) {
  const tabs = natureEnabled() ? [...TABS.slice(0, 3), NATURE_TAB, ...TABS.slice(3)] : TABS;
  return (
    <>
      <Nav />
      <main id="main">
        <section className="grid-bg" style={{ borderBottom: "1px solid var(--line)", padding: "28px 0 0" }}>
          <div className="wrap">
            <div className="kicker">The SPARC Labs Field Kit · your account, shown with Sample A</div>
            <h1 style={{ fontSize: "var(--fs-h1)", fontWeight: 800, letterSpacing: "-0.025em", margin: "6px 0 0" }}>
              More than a report: your house, its models and your plan.
            </h1>
            <p style={{ color: "var(--ink-2)", maxWidth: "70ch", margin: "10px 0 0", lineHeight: 1.6 }}>
              After you buy, this is your account. Every finding links to a lab where you try fixes on your own house and see what
              they change. This one is a sample: a real South Street row house, with its address and its map left out.
            </p>
            <nav className="hx-tabs" aria-label="Demo pages" style={{ marginTop: 18, borderBottom: 0 }}>
              {tabs.map((t) => (
                <Link key={t.key} href={t.href as Route} aria-current={t.key === active ? "page" : undefined}>
                  {t.label}
                </Link>
              ))}
            </nav>
          </div>
        </section>
        <section style={{ padding: "28px 0 80px" }}>
          <div className="wrap">{children}</div>
        </section>
      </main>
      <Footer />
    </>
  );
}
