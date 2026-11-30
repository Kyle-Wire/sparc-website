"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import type { CoverageResult } from "@/lib/coverage/rules";
import { NOTIFY_NOTE, SEND_RESULT_NOTE, UPDATES_CONSENT } from "@/lib/coverage/lead";
import { INQUIRY_KINDS, INQUIRY_NOTE, type InquiryKind } from "@/lib/coverage/inquiry";
import { recallPoint, rememberPoint } from "@/components/place/place-point";

type Answer = CoverageResult & { slug: string };

const VERDICT_TAG: Record<CoverageResult["verdict"], string> = {
  yes: "we can model this",
  new_place: "we can model this",
  unknown: "we can very likely model this",
  no: "not yet · data limits",
  not_home: "homes only",
};

const STATE_WORD = { in: "In the report", note: "In the report, with a note", out: "Not possible here yet" } as const;

/**
 * The free address check. The typed address goes only to /api/geocode (as the
 * search box on the home page does); the check itself is asked with the
 * rounded block. Nothing is stored unless the visitor asks for the result by
 * email.
 */
export function AddressCheck({ initialSlug, initialLabel }: { initialSlug?: string | null; initialLabel?: string | null }) {
  const [address, setAddress] = useState("");
  const [phase, setPhase] = useState<"idle" | "finding" | "checking" | "done">(initialSlug ? "checking" : "idle");
  const [error, setError] = useState<string | null>(null);
  const [found, setFound] = useState<{ slug: string; matched: string; street: boolean } | null>(
    initialSlug ? { slug: initialSlug, matched: initialLabel ?? "", street: false } : null,
  );
  const [answer, setAnswer] = useState<Answer | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  async function check(slug: string, point?: { lat: number; lon: number } | null) {
    setPhase("checking");
    setError(null);
    await ask(slug, point);
  }

  /** Asks for the check; only sets state once the answer is back. The exact
   *  point, when this tab has it, only picks the building for the homes-only
   *  check; the server neither keeps it nor sends it on. */
  async function ask(slug: string, point?: { lat: number; lon: number } | null) {
    const p = point ?? recallPoint(slug);
    try {
      const res = await fetch("/api/coverage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, point: p ? { lat: p.lat, lon: p.lon } : undefined }),
      });
      const a = (await res.json()) as Answer & { error?: string };
      if (!res.ok || a.error) throw new Error(a.error ?? "The check did not finish.");
      setAnswer(a);
      setPhase("done");
      requestAnimationFrame(() => resultRef.current?.focus());
    } catch (e) {
      setError(e instanceof Error ? e.message : "The check did not finish. Try again in a minute.");
      setPhase("idle");
    }
  }

  useEffect(() => {
    if (initialSlug) void ask(initialSlug);
    // Runs once for the block in the page address.
  }, [initialSlug]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (phase === "finding" || phase === "checking") return;
    const text = address.trim();
    if (text.length < 5) {
      setError("Type a street address with its city and state.");
      return;
    }
    setPhase("finding");
    setError(null);
    setAnswer(null);
    try {
      const res = await fetch("/api/geocode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address: text }),
      });
      const g = (await res.json()) as { slug?: string; point?: { lat: number; lon: number }; matched?: string; precision?: string; error?: string };
      if (!res.ok || !g.slug) throw new Error(g.error ?? "We could not find that address.");
      if (g.point && g.precision === "house") rememberPoint({ slug: g.slug, ...g.point, matched: g.matched ?? "" });
      setFound({ slug: g.slug, matched: g.matched ?? text, street: g.precision === "street" });
      await check(g.slug, g.point && g.precision === "house" ? g.point : null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "We could not find that address.");
      setPhase("idle");
    }
  }

  const busy = phase === "finding" || phase === "checking";

  return (
    <div className="cov">
      <form className="cov-search card" onSubmit={onSubmit} role="search" aria-label="Check an address">
        <label className="label" htmlFor="cov-address">
          The home&apos;s street address
        </label>
        <div className="cov-search-row">
          <input
            id="cov-address"
            className="input"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            autoComplete="street-address"
            placeholder="Number, street, city, state"
            maxLength={200}
            disabled={busy}
          />
          <button type="submit" className="btn btn-accent" disabled={busy}>
            {phase === "finding" ? "Finding it…" : phase === "checking" ? "Checking…" : "Check it"} <span className="arrow">→</span>
          </button>
        </div>
        <p className="cov-hint">
          Free, no sign-up. We use the address to find the block, then forget it. Nothing is kept unless you ask us to email
          you the result.
        </p>
        {error && (
          <p className="journey-error" role="alert">
            {error}
          </p>
        )}
      </form>

      {phase === "checking" && (
        <div className="cov-pending card" aria-live="polite">
          <p>
            <strong>Checking the block{found?.matched ? ` at ${found.matched}` : ""}.</strong> Asking USGS for its lidar survey,
            FEMA for the flood map and the census for the tract. This usually takes a few seconds.
          </p>
        </div>
      )}

      {answer && phase === "done" && (
        <div className="cov-result card" data-verdict={answer.verdict} ref={resultRef} tabIndex={-1} aria-live="polite">
          <span className="stamp" data-tone={answer.canOrder ? "accent" : "muted"}>
            {VERDICT_TAG[answer.verdict]}
          </span>
          <h2 className="cov-headline">{answer.headline}</h2>
          {(found?.matched || answer.where) && (
            <p className="cov-where">
              {found?.matched ? found.matched : `The block you checked, in ${answer.where}`}
              {found?.street ? ". We found the street, not the house, so this is the nearest block on it" : ""}
            </p>
          )}
          <p className="cov-detail">{answer.detail}</p>

          {answer.teaser && (
            <blockquote className="cov-teaser">
              <span className="cov-teaser-k">From the public record</span>
              <p>{answer.teaser.line}</p>
              <cite>{answer.teaser.source}</cite>
            </blockquote>
          )}

          {answer.hazards.length > 0 && (
            <ul className="cov-hazards">
              {answer.hazards.map((h) => (
                <li key={h.id} data-state={h.state}>
                  <span className="hazard-mark" data-hazard={h.id} aria-hidden />
                  <div>
                    <strong>{h.name}</strong> <span className="cov-state">{STATE_WORD[h.state]}</span>
                    <p>{h.line}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <p className="cov-timing">{answer.timing}</p>
          <div className="cov-actions">
            {answer.verdict === "not_home" ? (
              <>
                <a className="btn btn-accent" href="#cov-inquiry">
                  Tell us about your project <span className="arrow">→</span>
                </a>
                <Link className="btn btn-ghost" href={`/place/${encodeURIComponent(answer.slug)}` as Route}>
                  Free block record
                </Link>
              </>
            ) : answer.canOrder ? (
              <>
                <Link className="btn btn-accent" href={`/report/buy?place=${encodeURIComponent(answer.slug)}` as Route}>
                  Order the report <span className="arrow">→</span>
                </Link>
                <Link className="btn" href="/report/sample">
                  Read a sample report
                </Link>
                <Link className="btn btn-ghost" href={`/place/${encodeURIComponent(answer.slug)}` as Route}>
                  Free block record
                </Link>
              </>
            ) : (
              <>
                <Link className="btn btn-accent" href={`/place/${encodeURIComponent(answer.slug)}` as Route}>
                  See the free public record for this block <span className="arrow">→</span>
                </Link>
                <Link className="btn btn-ghost" href="/data">
                  Every free source we read
                </Link>
              </>
            )}
          </div>

          <details className="cov-checked">
            <summary>What we checked</summary>
            <ul>
              {answer.checked.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            <p>
              The same checks run again when an order comes in, before any work starts. If one fails then, you are told and
              charged nothing.
            </p>
          </details>

          {answer.verdict === "not_home" ? (
            <Inquiry slug={answer.slug} useTag={answer.useTag ?? null} />
          ) : answer.canOrder ? (
            <EmailMe slug={answer.slug} />
          ) : (
            <NotifyMe slug={answer.slug} />
          )}
        </div>
      )}
    </div>
  );
}

/** "We only cover homes right now": a note to us instead of a dead end. A
 *  school or firm is a future customer; someone whose home is mis-mapped gets
 *  a person to look. */
function Inquiry({ slug, useTag }: { slug: string; useTag: string | null }) {
  const [kind, setKind] = useState<InquiryKind>("project");
  const [form, setForm] = useState({ name: "", email: "", organization: "", message: "", website: "" });
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    setError(null);
    try {
      const res = await fetch("/api/coverage/inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, kind, slug, useTag }),
      });
      const a = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !a.ok) throw new Error(a.error ?? "We could not send that just now.");
      setState("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "We could not send that just now.");
      setState("idle");
    }
  }

  if (state === "sent") {
    return (
      <div className="cov-email cov-email-done" role="status" id="cov-inquiry">
        <strong>Thanks, it&apos;s with us.</strong> A person reads every note and writes back to {form.email}, usually within two working days.
      </div>
    );
  }
  return (
    <form className="cov-email cov-inquiry" onSubmit={onSubmit} id="cov-inquiry">
      <fieldset className="cov-kind">
        <legend className="label">What is this about?</legend>
        {(Object.keys(INQUIRY_KINDS) as InquiryKind[]).map((k) => (
          <label key={k} className="cov-optin">
            <input type="radio" name="cov-kind" value={k} checked={kind === k} onChange={() => setKind(k)} />
            <span>{INQUIRY_KINDS[k]}</span>
          </label>
        ))}
      </fieldset>
      <div className="cov-inquiry-grid">
        <label>
          <span className="label">Your name</span>
          <input className="input" value={form.name} onChange={set("name")} maxLength={200} autoComplete="name" />
        </label>
        <label>
          <span className="label">Email</span>
          <input className="input" type="email" required value={form.email} onChange={set("email")} maxLength={320} autoComplete="email" placeholder="you@example.com" />
        </label>
        {kind === "project" && (
          <label className="cov-inquiry-wide">
            <span className="label">Organization (optional)</span>
            <input className="input" value={form.organization} onChange={set("organization")} maxLength={200} autoComplete="organization" />
          </label>
        )}
        <label className="cov-inquiry-wide">
          <span className="label">{kind === "project" ? "What would you like to know about the site?" : "Tell us about the home"}</span>
          <textarea
            className="input"
            required
            rows={4}
            maxLength={2000}
            value={form.message}
            onChange={set("message")}
            placeholder={kind === "project" ? "For example: flood and heat across a campus of 12 buildings, for a resilience plan." : "For example: it's a single-family house; the map shows the old shop that used to be here."}
          />
        </label>
        <input className="cov-trap" tabIndex={-1} autoComplete="off" aria-hidden value={form.website} onChange={set("website")} name="website" />
      </div>
      <button type="submit" className="btn" disabled={state === "sending"}>
        {state === "sending" ? "Sending…" : "Send it"}
      </button>
      <p className="cov-hint">{INQUIRY_NOTE}</p>
      {error && (
        <p className="journey-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

async function sendLead(email: string, slug: string, updates: boolean): Promise<void> {
  const res = await fetch("/api/coverage/lead", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, slug, updates }),
  });
  const a = (await res.json()) as { ok?: boolean; error?: string };
  if (!res.ok || !a.ok) throw new Error(a.error ?? "We could not save that just now.");
}

/** For a "not yet": one form whose only purpose is the note when we can model
 *  the place, so pressing its button is the opt-in. */
function NotifyMe({ slug }: { slug: string }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    setError(null);
    try {
      await sendLead(email, slug, true);
      setState("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "We could not save that just now.");
      setState("idle");
    }
  }

  if (state === "sent") {
    return (
      <div className="cov-email cov-email-done" role="status">
        <strong>Done.</strong> We&apos;ll write to {email} once, when we can model this place. Nothing else.
      </div>
    );
  }
  return (
    <form className="cov-email" onSubmit={onSubmit}>
      <label className="label" htmlFor="cov-notify">
        Tell me when you can model it
      </label>
      <div className="cov-search-row">
        <input
          id="cov-notify"
          className="input"
          type="email"
          required
          maxLength={320}
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
        />
        <button type="submit" className="btn" disabled={state === "sending"}>
          {state === "sending" ? "Saving…" : "Let me know"}
        </button>
      </div>
      <p className="cov-hint">{NOTIFY_NOTE}</p>
      {error && (
        <p className="journey-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

function EmailMe({ slug }: { slug: string }) {
  const [email, setEmail] = useState("");
  const [updates, setUpdates] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    setError(null);
    try {
      await sendLead(email, slug, updates);
      setState("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "We could not save that just now.");
      setState("idle");
    }
  }

  if (state === "sent") {
    return (
      <div className="cov-email cov-email-done" role="status">
        <strong>Sent.</strong> The result is on its way to {email}.{" "}
        {updates ? "We will write once more, when reports open to you or we can cover this place." : "That is the only email this check sends."}
      </div>
    );
  }

  return (
    <form className="cov-email" onSubmit={onSubmit}>
      <label className="label" htmlFor="cov-email">
        Not deciding today? Email me this result
      </label>
      <div className="cov-search-row">
        <input
          id="cov-email"
          className="input"
          type="email"
          required
          maxLength={320}
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
        />
        <button type="submit" className="btn" disabled={state === "sending"}>
          {state === "sending" ? "Sending…" : "Send it"}
        </button>
      </div>
      <label className="cov-optin">
        <input type="checkbox" checked={updates} onChange={(e) => setUpdates(e.target.checked)} />
        <span>{UPDATES_CONSENT}</span>
      </label>
      <p className="cov-hint">{SEND_RESULT_NOTE}</p>
      {error && (
        <p className="journey-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
