import type { Metadata } from "next";
import type { Route } from "next";
import Link from "next/link";
import { withPage } from "@/lib/seo";
import { Nav, Footer } from "@/components/shell/Shell";
import { PageHero } from "@/components/marketing/page-shell";
import { REPORT, RUSH, rushEnabled } from "@/lib/payments";
import { EMAIL_PRIMARY } from "@/lib/brand";
import {
  APPLY_ERRORS,
  APPROVED_DESCRIPTION,
  DO_NOT_SAY,
  KIND_LABELS,
  NOBODY_PAID,
  PARTNER_COOKIE_DAYS,
  PARTNER_KINDS,
  PARTNER_NEVER_SEES,
  PARTNER_SEES,
  PLEDGE,
} from "@/lib/partners/rules";
import "@/components/commerce/commerce.css";
import "@/styles/partners.css";

export const metadata: Metadata = withPage("/partners", {
  title: "For agents, inspectors and lenders",
  description:
    "Your clients ask about flooding, heat and the ground. Send them to a free address check and a plain-words report on the block around the house, ready in working days, not weeks.",
});

// The partner page (thread "Build a referral partner program", 29 Nov 2026;
// plan docs/partners.md). Reframed 30 Nov 2026 at Kyle's ask: lead with what
// recommending us does for the professional and their clients, not with the
// fact that we pay nothing. The no-payment rule (RESPA, 12 CFR 1024.14) is
// unchanged and sits in one calm line, the pledge, the FAQ and the small print.
// Checked 30 Nov against the legal research (project files legal/research2,
// C2-realestate.md): what we may offer (Q7), the partner's name as plain text
// (P2), status only with the buyer's revocable tick (P3), talks (P4), our-brand
// handout (P5), list-price sales (P6), no fee to disclose (P7), the pledge
// (P11) and the do-not-say list (P12). Every promise
// here is enforced in code: the cookie and link in src/app/r/[code], what a
// partner sees in src/app/account/partner, the pledge in src/lib/partners/rules.ts.

type Props = { searchParams: Promise<{ applied?: string; error?: string }> };

type Card = { t: string; b: string; href?: Route; link?: string };

function forClients(): Card[] {
  return [
    {
      t: "A free answer in seconds",
      b: "The address check says whether we can model a house and gives one line from the public record. Free, no sign-up, good on a phone at a showing.",
      href: "/check",
      link: "Try the address check",
    },
    {
      t: "A report inside the inspection window",
      b: `Ready within ${REPORT.deliveryDays} working days${rushEnabled() ? `, or ${RUSH.workingDays} with a rush when there is room` : ""}. The order form asks for the inspection deadline and says plainly if we cannot make it.`,
    },
    {
      t: "A one-page summary they can forward",
      b: "Each report comes with a short summary for a spouse, a parent or you, and view-only share links your client controls and can turn off.",
      href: "/report/sample",
      link: "See a sample report",
    },
    {
      t: "Plain words, treated like adults",
      b: "What the street does in a storm, how hot it runs on a summer night, whether the ground moves, the wind on the walls. Each finding with its range and its source, no scare scores.",
    },
  ];
}

const FOR_YOU: Card[] = [
  {
    t: "An answer for the questions outside your job",
    b: "Buyers ask agents and inspectors about flooding and heat all the time. You don't have to guess or shrug: you have somewhere good to send them.",
  },
  {
    t: "Clients remember who brought it up",
    b: "The professional who raised the block before closing is the one a buyer thanks after the first big storm, and the one they recommend.",
  },
  {
    t: "Ready for the disclosure questions",
    b: "Pennsylvania's new disclosure law adds flood questions for sellers from summer 2028, so more buyers will ask. A neutral source to point to makes that conversation easier.",
  },
  {
    t: "Advice that is clearly yours",
    b: `${NOBODY_PAID} It carries no conflict and needs no fee disclosure, and nobody can change what a report says, so it reads as what it is: looking out for your client.`,
  },
];

const WORKFLOW: Card[] = [
  { t: "Your own link and QR", b: "A short link (sparclabs.co/r/yourcode) and our one-page handout carrying your QR, to text, email or leave at a walkthrough." },
  {
    t: "Samples to show, not tell",
    b: "Sample reports on demonstration houses and a short guide to reading one, so you can show a client what they would get before they decide.",
    href: "/report/sample",
    link: "Open the sample",
  },
  { t: "Know when it's ready", b: "If your client ticks the box, your partner page shows their first name and the day their report is ready, so you can plan the next step." },
  { t: "See it when they share it", b: "Clients can send you a view-only link to their report or its summary. They decide, and they can turn it off." },
  { t: "A talk for your office", b: "A short session on reading the block, the sample report and what it is not. Offered to any office or inspector group on request, on the same terms." },
  { t: "A person to ask", b: "A named contact who answers your clients' questions quickly, and early word when we start covering a new place." },
];

const STEPS = [
  { n: "1", t: "Apply", b: "Tell us who you are and where you work. A person reads every application." },
  { n: "2", t: "Get your link", b: "Once approved you get your link, a QR code, the handout, and a page that tells you when a client who said yes has their report." },
  { n: "3", t: "Your client looks", b: "The link opens the free address check. If they want the house report, they order it themselves." },
  { n: "4", t: "You hear it's ready", b: "Only if your client ticks the box: their first name and the day the report is ready. Never what it says." },
];

const FAQ = [
  {
    q: "What does it cost me?",
    a: "Nothing. Applying, your link, the handout, your partner page and the office talk are free, and your clients pay the same price as everyone else.",
  },
  {
    q: "Is there a referral fee?",
    a: `No, in either direction. ${NOBODY_PAID} Because nobody is paid, there is no referral fee for you to disclose. Tell clients the report is optional and that you are not paid for suggesting it.`,
  },
  {
    q: "Do my clients get a discount?",
    a: "Not today. One price for everyone, whoever suggested us.",
  },
  {
    q: "What if a report finds something that hurts the sale?",
    a: "Then the report says so, in the same words it would use for anyone. No one can see, change, soften or delay a finding. A deal that survives the truth is a better deal, and your client will remember you gave them the chance to know.",
  },
  {
    q: "Can I buy a report as a closing gift?",
    a: "That is planned at the public price, the same as anyone pays, once our attorney has confirmed it. There is no partner price or bulk rate. Apply now and we will write when it is ready.",
  },
  {
    q: "Is it a home inspection?",
    a: "No. It is an environmental screening of the block and the house's place in it, from public data and our own models, and nobody visits the house. It works alongside a home inspection and does not replace one, an elevation certificate, an appraisal or an insurance quote.",
  },
  {
    q: "What does my link do in my client's browser?",
    a: `It remembers your code for ${PARTNER_COOKIE_DAYS} days in one first-party cookie, so an order placed later still knows who suggested us. It is not used for advertising and is never shared. The privacy page lists it.`,
  },
];

function CardGrid({ cards }: { cards: Card[] }) {
  return (
    <div className="pt-grid">
      {cards.map((w) => (
        <div key={w.t} className="card pt-cell">
          <h3>{w.t}</h3>
          <p>{w.b}</p>
          {w.href && (
            <p className="pt-cell-link">
              <Link href={w.href}>{w.link} →</Link>
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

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
          title="Your clients ask about flooding. Now you have an answer."
          lead="SPARC Labs reads the block around a home: where storm water runs and stands, how hot the street gets, whether the ground moves, the wind on the walls. Send clients to a free address check, and to a plain-words report when they want one."
          accent="var(--flood)"
        />
        <section>
          <div className="wrap">
            <div className="row" style={{ gap: 10, flexWrap: "wrap", marginBottom: 28 }}>
              <a className="btn btn-accent" href="#apply">
                Get your link <span className="arrow">→</span>
              </a>
              <Link className="btn" href="/report/sample">
                See a sample report
              </Link>
            </div>
            <div className="kicker">for your clients</div>
            <h2 style={{ margin: "8px 0 20px" }}>The block, in time for the decision.</h2>
            <CardGrid cards={forClients()} />
          </div>
        </section>

        <section style={{ background: "var(--paper-2)" }}>
          <div className="wrap">
            <div className="kicker">for you</div>
            <h2 style={{ margin: "8px 0 20px" }}>Be the professional who thought of it.</h2>
            <CardGrid cards={FOR_YOU} />
          </div>
        </section>

        <section>
          <div className="wrap">
            <div className="kicker">in your week</div>
            <h2 style={{ margin: "8px 0 20px" }}>Fits how you already work.</h2>
            <CardGrid cards={WORKFLOW} />
          </div>
        </section>

        <section style={{ background: "var(--paper-2)" }}>
          <div className="wrap">
            <div className="kicker">how it works</div>
            <h2 style={{ margin: "8px 0 20px" }}>Four steps. Your client decides at every one.</h2>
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

        <section>
          <div className="wrap">
            <div className="kicker">what you see</div>
            <h2 style={{ margin: "8px 0 20px" }}>A heads-up for you. The report stays with your client.</h2>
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
                <p className="pt-small">
                  A client can always send you their report themselves, and can turn off the heads-up at any time. That
                  is their choice, not ours.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section id="apply">
          <div className="wrap pt-apply">
            <div>
              <div className="kicker">how we work together</div>
              <h2 style={{ margin: "8px 0 16px" }}>Promises that keep your name good.</h2>
              <ol className="pt-pledge">
                {PLEDGE.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ol>
              <div className="card pt-cell pt-words">
                <h3>The approved words</h3>
                <p>&ldquo;{APPROVED_DESCRIPTION}&rdquo;</p>
                <h3>Please never say or imply</h3>
                <ul>
                  {DO_NOT_SAY.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </div>
              <p className="pt-small">
                Ours to you: we answer your clients ourselves, never sell their data, and treat a report that turns out
                materially wrong as ours to fix or refund.
              </p>
            </div>

            <div className="card pt-form-card">
              <div className="kicker">apply</div>
              <h2 style={{ margin: "6px 0 14px" }}>Get your link</h2>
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
                  <label className="label" htmlFor="p-licence">License or member number (optional)</label>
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
                    <span>I agree to the promises and the approved words above.</span>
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
            <p className="pt-small" style={{ marginTop: 20, maxWidth: 820 }}>
              SPARC Labs pays no referral fees, credits, gifts or other compensation to anyone for recommending its
              reports, and offers no discount tied to a partner&apos;s link, in line with the Real Estate Settlement
              Procedures Act (12 CFR 1024.14). A SPARC Labs Field Kit report is an environmental screening, not a home
              inspection, appraisal, elevation certificate, flood determination or insurance quote.
            </p>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
