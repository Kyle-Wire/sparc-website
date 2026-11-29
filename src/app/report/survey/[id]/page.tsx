import type { Metadata } from "next";
import Link from "next/link";
import { Nav, Footer } from "@/components/shell/Shell";
import { PageHero } from "@/components/marketing/page-shell";
import { EMAIL_PRIMARY } from "@/lib/brand";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { surveyLinkValid } from "@/lib/survey/link";
import { ORDER_ID } from "@/lib/survey/token";
import { CHANGED, PRICE_BANDS, USEFUL_LABELS } from "@/lib/survey/answers";
import { trackServerEvent } from "@/lib/funnel/track";
import "@/components/commerce/commerce.css";
import "@/components/survey/survey.css";

export const metadata: Metadata = {
  title: "How was your report?",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ t?: string; done?: string; error?: string }>;
};

type Saved = {
  useful: number; recommend: number | null; changed: string | null; price_band: string | null;
  unclear: string | null; who_else: string | null; anything_else: string | null;
  quote_ok: boolean; quote_name: string | null; quote_city: string | null;
};

// The post-report survey. The link in the buyer's email carries a token made
// from the order id (src/lib/survey/token.ts), so no sign-in is needed and
// nobody can answer for someone else's order. Every buyer is asked, there is
// no reward, and a quote is used only with the buyer's yes and their exact
// words (business/17-reviews-and-consent.md, the FTC rule 16 CFR 465).
export default async function SurveyPage({ params, searchParams }: Props) {
  const { id } = await params;
  const sp = await searchParams;
  const token = (sp.t ?? "").slice(0, 64);

  const shell = (body: React.ReactNode) => (
    <>
      <Nav active="pricing" />
      <main id="main">
        <PageHero kicker="the house report · four minutes" title="How was your report?" lead="" accent="var(--flood)" />
        <div className="wrap buy-wrap">
          <section className="card buy-form" style={{ maxWidth: 680 }}>{body}</section>
        </div>
      </main>
      <Footer />
    </>
  );

  const notOpen = (why: string) =>
    shell(
      <div className="buy-signin">
        <p>{why}</p>
        <p>
          You can always write to <a href={`mailto:${EMAIL_PRIMARY}`}>{EMAIL_PRIMARY}</a> instead. A person reads every
          message.
        </p>
      </div>,
    );

  if (!ORDER_ID.test(id) || !surveyLinkValid(id, token)) {
    return notOpen("This survey link is not complete. Open it again from the email we sent, or copy the whole link.");
  }

  let status: string | null = null;
  let saved: Saved | null = null;
  try {
    const db = createSupabaseAdminClient();
    const { data: o } = await db.from("report_orders").select("status").eq("id", id).maybeSingle<{ status: string }>();
    status = o?.status ?? null;
    const { data: s } = await db.from("report_surveys").select("*").eq("order_id", id).maybeSingle<Saved>();
    saved = s ?? null;
  } catch {
    return notOpen("Something went wrong on our side. Please try the link again in a minute.");
  }
  if (!status) return notOpen("We cannot find that order.");
  if (status !== "delivered" && status !== "refunded") {
    return notOpen("The survey opens once your report has been delivered. We will send you the link then.");
  }

  if (sp.done === "1") {
    return shell(
      <div className="buy-signin" role="status">
        <p>
          <strong>Thank you.</strong> Kyle reads every answer, good and bad, and what you wrote goes into the list of
          things to fix.
          {saved?.quote_ok ? " Before anything you wrote appears on the site, we will email you the exact words to check." : ""}
        </p>
        <p>
          You can change your answers with the same link at any time. <Link href="/account/reports">Back to your reports</Link>
        </p>
      </div>,
    );
  }

  trackServerEvent("survey_open", { again: Boolean(saved) }, undefined);

  const v = saved;
  return shell(
    <form method="post" action="/api/reports/survey" className="survey-form">
      <input type="hidden" name="order" value={id} />
      <input type="hidden" name="t" value={token} />
      <p className="buy-hint" style={{ fontSize: 14 }}>
        We are a small company and we would like to know honestly how it went. Only the first question is needed; skip
        anything else. There is no reward for answering, and none for saying something nice.
      </p>
      {sp.error === "useful" && <p className="survey-error" role="alert">Pick how useful the report was (question 1).</p>}
      {sp.error === "quote" && <p className="survey-error" role="alert">To be quoted, add a first name and a city, or untick the box.</p>}
      {sp.error === "save" && <p className="survey-error" role="alert">Something went wrong saving that. Please press Send again.</p>}

      <fieldset className="survey-q">
        <legend>1. How useful was the report?</legend>
        <div className="survey-scale" data-n="5">
          {USEFUL_LABELS.map((label, i) => (
            <label key={label}>
              <input type="radio" name="useful" value={String(i + 1)} required defaultChecked={v?.useful === i + 1} />
              {i + 1}
              <small>{label}</small>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="survey-q">
        <legend>2. Did it change a question you asked, or a decision you made?</legend>
        <div className="survey-choices">
          {CHANGED.map((c) => (
            <label key={c.value}>
              <input type="radio" name="changed" value={c.value} defaultChecked={v?.changed === c.value} />
              {c.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="survey-q">
        <label className="label" htmlFor="s-unclear">3. Was anything in the report unclear?</label>
        <textarea id="s-unclear" name="unclear" className="input" maxLength={2000} defaultValue={v?.unclear ?? ""} style={{ minHeight: 80, resize: "vertical" }} />
      </div>

      <fieldset className="survey-q">
        <legend>4. What would you have paid for it?</legend>
        <div className="survey-choices">
          {PRICE_BANDS.map((c) => (
            <label key={c.value}>
              <input type="radio" name="price_band" value={c.value} defaultChecked={v?.price_band === c.value} />
              {c.label}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="survey-q">
        <legend>5. How likely are you to suggest us to a friend who is buying a home?</legend>
        <div className="survey-scale" data-n="11">
          {Array.from({ length: 11 }, (_, n) => (
            <label key={n}>
              <input type="radio" name="recommend" value={String(n)} defaultChecked={v?.recommend === n} />
              {n}
            </label>
          ))}
        </div>
        <div className="survey-ends"><span>0 · not at all</span><span>10 · certainly</span></div>
      </fieldset>

      <div className="survey-q">
        <label className="label" htmlFor="s-who">6. Who else should have one?</label>
        <p className="buy-hint">A kind of person, not a name: an agent, a neighbour, your insurer.</p>
        <input id="s-who" name="who_else" className="input" maxLength={1000} defaultValue={v?.who_else ?? ""} />
      </div>

      <div className="survey-q">
        <label className="label" htmlFor="s-else">Anything else?</label>
        <textarea id="s-else" name="anything_else" className="input" maxLength={2000} defaultValue={v?.anything_else ?? ""} style={{ minHeight: 70, resize: "vertical" }} />
      </div>

      <div className="survey-quote">
        <label className="buy-agree" style={{ margin: 0 }}>
          <input type="checkbox" name="quote_ok" value="yes" defaultChecked={v?.quote_ok} />
          <span>
            You may quote what I wrote on your site, with my first name and city. We will email you the exact words
            first, and take it down whenever you ask.
          </span>
        </label>
        <div className="survey-quote-fields">
          <div className="buy-fact">
            <label htmlFor="s-qname">First name</label>
            <input id="s-qname" name="quote_name" className="input" maxLength={60} defaultValue={v?.quote_name ?? ""} autoComplete="given-name" />
          </div>
          <div className="buy-fact">
            <label htmlFor="s-qcity">City or neighbourhood</label>
            <input id="s-qcity" name="quote_city" className="input" maxLength={80} defaultValue={v?.quote_city ?? ""} />
          </div>
        </div>
      </div>

      <button type="submit" className="btn buy-submit">{v ? "Update my answers" : "Send"}</button>
    </form>,
  );
}
