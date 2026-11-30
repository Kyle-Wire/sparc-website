import type { Metadata } from "next";
import Link from "next/link";
import { Nav, Footer } from "@/components/shell/Shell";
import { PageHero } from "@/components/marketing/page-shell";
import "@/components/coverage/coverage.css";

export const metadata: Metadata = { title: "Forget my email", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ token?: string; done?: string }> };

// The link in every address-check email. One button, so a mail scanner that
// opens links cannot delete anything by itself.
export default async function ForgetPage({ searchParams }: Props) {
  const sp = await searchParams;
  const done = sp.done ?? null;
  return (
    <>
      <Nav active="pricing" />
      <main id="main">
        <PageHero kicker="your address check" title={done === "1" ? "Done. We have forgotten you." : "Forget my email"} accent="var(--flood)" />
        <div className="wrap-narrow" style={{ padding: "32px var(--wrap-pad) 72px", fontSize: 15, lineHeight: 1.6, color: "var(--ink-2)" }}>
          {done === "1" ? (
            <p>Your email, the block you checked and the result are deleted. We will not write again.</p>
          ) : done ? (
            <p>
              That did not work{done === "bad" ? ": the link is not complete" : ""}. Write to us from the address you used and a
              person will delete it by hand. <Link href="/contact">Contact</Link>
            </p>
          ) : sp.token ? (
            <form method="post" action="/api/coverage/forget" style={{ display: "grid", gap: 12, justifyItems: "start" }}>
              <input type="hidden" name="token" value={sp.token} />
              <p style={{ margin: 0 }}>This deletes your email, the block you checked and its result. It cannot be undone.</p>
              <button type="submit" className="btn btn-accent">
                Delete it
              </button>
            </form>
          ) : (
            <p>Open this page from the link in our email.</p>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
