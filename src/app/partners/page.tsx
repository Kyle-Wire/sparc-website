import type { Metadata } from "next";
import type { Route } from "next";
import Link from "next/link";
import { withPage } from "@/lib/seo";
import { Nav, Footer } from "@/components/shell/Shell";
import { PageHero } from "@/components/marketing/page-shell";
import { REPORT } from "@/lib/payments";
import { EMAIL_PRIMARY } from "@/lib/brand";
import { APPLY_ERRORS, KIND_LABELS, PARTNER_COOKIE_DAYS, PARTNER_KINDS, PARTNER_NEVER_SEES, PARTNER_SEES, PLEDGE } from "@/lib/partners/rules";
import "@/components/commerce/commerce.css";
import "@/styles/partners.css";

export const metadata: Metadata = withPage("/partners", {
  title: "For agents, inspectors and lenders",
  description:
    "Send your clients to SPARC Labs with a link of your own. We pay no referral fees, findings never change for anyone, and you never see a client's report unless they share it.",
});

// The partner page (thread "Build a referral partner program", 29 Nov 2026;
// plan docs/partners.md). The program pays nothing: RESPA bans any thing of
// value for referring settlement-service business, inspections included, and
// a referral nobody is paid for is the one a buyer can trust. Every promise on
// this page is enforced in code: the cookie and link in src/app/r/[code], what
// a partner sees in src/app/account/partner, the pledge in
// src/lib/partners/rules.ts.

type Props = { searchParams: Promise<{ applied?: string; error?: string }> };

const WHY = [
  {
    t: "You pointed them to it",
    b: "If a buyer floods or swelters years later and asks why nobody mentioned it, you did. Pennsylvania's new disclosure law adds flood questions for sellers, so buyers will ask more.",
  },
  {
    t: "An answer for questions outside your job",
    b: "Buyers ask inspectors and agents about flooding, heat and the ground, and it is not your job to model them. Now you have somewhere good to send them.",
  },
  {
    t: "Thorough, at no cost to anyone",
    b: `The block record is free for any address. The house report, if your client wants it, is ready within ${REPORT.deliveryDays} working days and the order form flags a tight inspection deadline.`,
  },
  {
    t: "Believable, because it is unpaid",
    b: "\"I get nothing for this\" makes your advice worth more. Findings lead with what they mean, in plain words, with no scare scores and no sales pitch.",
  },
];

const STEPS = [
  { n: "1", t: "Apply", b: "Tell us who you are and where you work, and take the pledge below. A person reads every application." },
  { n: "2", t: "Get your link", b: "Once approved you get a short link of your own (sparclabs.co/r/yourcode), a QR code and a one-page handout to give clients." },
  { n: "3", t: "Your client looks", b: "The link opens the site's free block lookup. If they want the house report they order it themselves, at the same price as everyone." },
  { n: "4", t: "You hear it's ready", b: "Only if your client ticks the box: your partner page shows their first name and the day their report is ready, so you can plan around it. Never what it says." },
];

const FAQ = [
  {
    q: "Do you pay referral fees, or give credits or gifts?",
    a: "No, never, to anyone. Federal mortgage law (RESPA) bans anything of value for referring business connected to a home purchase, and inspections are on its list. Beyond the law, a recommendation that is not bought is the one your client can trust, and it protects you too.",
  },
  {
    q: "Does my client get a discount through my link?",
    a: "No. There is one price for everyone. Your link only tells us who suggested us, so we can thank you in words and, if your client agrees, tell you when the report is ready.",
  },
  {
    q: "What if a report finds something that hurts the sale?",
    a: "Then the report says so, in the same words it would use for anyone. No partner can see, change, soften or delay a finding, and asking us to is the one thing that ends a partnership. Buyers deserve the truth, and a deal that survives it is a better deal.",
  },
  {
    q: "Can I buy reports for my clients, or for a listing?",
    a: "Not yet. A pack for professionals is planned after our attorney has reviewed how it can be offered. Apply now and we will write when it is ready.",
  },
  {
    q: "Is it a home inspection?",
    a: "No. It is an environmental screening of the block and the house's place in it, built from public data and our own models. It does not replace a home inspection, an elevation certificate, an appraisal or an insurance quote, and we ask partners not to describe it that way.",
  },
  {
    q: "What does the link do in my client's browser?",
    a: `It remembers your code for ${PARTNER_COOKIE_DAYS} days in one first-party cookie, so an order placed later still knows who suggested us. It is not used for advertising and is never shared. The privacy page lists it.`,
  },
];

export default async function PartnersPage({ searchParams }: Props) {
  const sp = await searchParams;
  const applied = sp.applied === "1";
  const error = sp.error ? APPLY_ERRORS[sp.error] ?? APPLY_ERRORS.save : null;

  return (
    <>
      <Nav />
      <main id="main">
        <PageHero
          kicker="for agents, inspectors, lenders and insurance agents"
          title="Give your clients the block, not just the house."
          lead="A link of your own that sends clients to a free look at their block, and to the SPARC Labs Field Kit report if they want it. We pay no referral fees, and findings never change for anyone."
          accent="var(--flood)"
        />

        <section>
          <div className="wrap">
            <div className="kicker">a tool for your clients, not a deal for you</div>
            <h2 style={{ margin: "8px 0 20px" }}>What recommending us does for you.</h2>
            <div className="pt-grid">
              {WHY.map((w) => (
                <div key={w.t} className="card pt-cell">
                  <h3>{w.t}</h3>
                  <p>{w.b}</p>
                </div>
              ))}
            </div>
            <p className="pt-links">
              <Link href="/report/sample">See a sample report →</Link>
              <Link href="/map">Try the free block lookup →</Link>
            </p>
          </div>
        </section>

        <section style={{ background: "var(--paper-2)" }}>
          <div className="wrap">
            <div className="pt-zero card">
              <div className="pt-zero-figure" aria-hidden>
                $0
              </div>
              <div>
                <div className="kicker">what we pay partners</div>
                <h2>Nothing. On purpose.</h2>
                <p>
                  No fees, credits, gifts or favours, and no discount tied to your link. The law around home purchases
                  forbids paying for referrals, and we would not want to anyway: when you tell a client about us, they
                  should know you gain nothing from it. That is what makes your word worth more than an ad.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section>
          <div className="wrap">
            <div className="kicker">how it works</div>
            <h2 style={{ margin: "8px 0 20px" }}>Four steps, and the client is in charge of every one.</h2>
            <ol className="pt-steps">
              {STEPS.map((s) => (
                <li key={s.n} className="pt-step">
                  <span className="pt-step-n" aria-hidden>
                    {s.n}
                  </span>
                  <h3>{s.t}</h3>
                  <p>{s.b}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section style={{ background: "var(--paper-2)" }}>
          <div className="wrap">
            <div className="kicker">what you see</div>
            <h2 style={{ margin: "8px 0 20px" }}>Counts for you. The report stays with your client.</h2>
            <div className="pt-two">
              <div className="card pt-cell">
                <h3>You see</h3>
                <ul>
                  {PARTNER_SEES.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </div>
              <div className="card pt-cell">
                <h3>You never see</h3>
                <ul>
                  {PARTNER_NEVER_SEES.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
                <p className="pt-small">A client can always send you their report themselves. That is their choice, not ours.</p>
              </div>
            </div>
          </div>
        </section>

        <section id="apply">
          <div className="wrap pt-apply">
            <div>
              <div className="kicker">the partner pledge</div>
              <h2 style={{ margin: "8px 0 16px" }}>The whole deal, in five lines.</h2>
              <ol className="pt-pledge">
                {PLEDGE.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ol>
              <p className="pt-small">
                We keep our side too: we answer clients ourselves, we never sell their data, and we treat a report that
                turns out materially wrong as ours to fix or refund.
              </p>
            </div>

            <div className="card pt-form-card">
              <div className="kicker">apply</div>
              <h2 style={{ margin: "6px 0 14px" }}>Become a partner</h2>
              {applied ? (
                <p className="pt-done" role="status">
                  <strong>Thanks, we have your application.</strong> A person will read it and write to you from{" "}
                  <span className="mono">{EMAIL_PRIMARY}</span>, usually within a few working days.
                </p>
              ) : (
                <form method="post" action="/api/partners/apply" className="pt-form">
                  {error && (
                    <p className="journey-error" role="alert">
                      {error}
                    </p>
                  )}
                  <label className="label" htmlFor="p-name">Your name</label>
                  <input id="p-name" name="name" className="input" required minLength={2} maxLength={120} autoComplete="name" />
                  <label className="label" htmlFor="p-email">Work email</label>
                  <input id="p-email" name="email" type="email" className="input" required maxLength={320} autoComplete="email" />
                  <label className="label" htmlFor="p-kind">What you do</label>
                  <select id="p-kind" name="kind" className="input" required defaultValue="">
                    <option value="" disabled>
                      Choose one
                    </option>
                    {PARTNER_KINDS.map((k) => (
                      <option key={k} value={k}>
                        {KIND_LABELS[k]}
                      </option>
                    ))}
                  </select>
                  <label className="label" htmlFor="p-org">Brokerage, company or group (optional)</label>
                  <input id="p-org" name="organization" className="input" maxLength={160} autoComplete="organization" />
                  <label className="label" htmlFor="p-area">Where you work (optional)</label>
                  <input id="p-area" name="area" className="input" maxLength={160} placeholder="For example: South Philly and Center City" />
                  <label className="label" htmlFor="p-licence">Licence or member number (optional)</label>
                  <input id="p-licence" name="licence" className="input" maxLength={80} />
                  <label className="label" htmlFor="p-phone">Phone (optional)</label>
                  <input id="p-phone" name="phone" type="tel" className="input" maxLength={24} autoComplete="tel" />
                  <label className="label" htmlFor="p-note">Anything we should know? (optional)</label>
                  <textarea id="p-note" name="note" className="input" maxLength={2000} style={{ minHeight: 72, resize: "vertical" }} />
                  <div className="pt-hp" aria-hidden>
                    <label htmlFor="p-website">Leave this empty</label>
                    <input id="p-website" name="website" tabIndex={-1} autoComplete="off" />
                  </div>
                  <label className="buy-agree">
                    <input type="checkbox" name="show_name" value="yes" />
                    <span>Show my name to clients who come through my link (&quot;Suggested by …&quot; on the order page).</span>
                  </label>
                  <label className="buy-agree">
                    <input type="checkbox" name="pledge" value="yes" required />
                    <span>I take the partner pledge above.</span>
                  </label>
                  <button type="submit" className="btn btn-accent">
                    Apply <span className="arrow">→</span>
                  </button>
                  <p className="pt-small">
                    We use these details only to run your partnership. <Link href={"/privacy#partners" as Route}>Privacy</Link>
                  </p>
                </form>
              )}
            </div>
          </div>
        </section>

        <section style={{ background: "var(--paper-2)" }}>
          <div className="wrap">
            <div className="kicker">questions</div>
            <h2 style={{ margin: "8px 0 20px" }}>What partners ask first</h2>
            <div className="pt-faq">
              {FAQ.map((f) => (
                <details key={f.q} className="card pt-cell">
                  <summary>{f.q}</summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
