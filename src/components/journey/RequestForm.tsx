"use client";

import * as React from "react";

/**
 * The last step of /start while the Field Kit cannot be bought on the site:
 * a request to a person, sent through the same /api/waitlist route the contact
 * form uses. Every hazard is in the Field Kit, so the request names none.
 *
 * Privacy (site-redesign-brief.md §8): the request carries the rounded block
 * from the page address, never the street address. If the work goes ahead the
 * address is asked for by email, and stays with the order.
 */
export function RequestForm({ slug }: { slug: string | null }) {
  const [form, setForm] = React.useState({ name: "", email: "", note: "" });
  const [state, setState] = React.useState<"idle" | "sending" | "ok" | "error">("idle");
  const [error, setError] = React.useState("");

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    setError("");
    const lines = [
      "Field Kit request (every hazard)",
      `Block: ${slug ?? "not given"}`,
      form.note ? `Note: ${form.note}` : null,
    ].filter(Boolean);
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: form.name, email: form.email, org: "", domain: "report", crs: "", reason: lines.join("\n") }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error ?? "Something went wrong.");
      setState("ok");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setState("error");
    }
  }

  if (state === "ok") {
    return (
      <div className="journey-sent card" role="status">
        <strong>Thank you, we have it.</strong> A person will reply to {form.email}.
      </div>
    );
  }

  return (
    <form className="journey-form" onSubmit={send}>
      <div className="grid-2" style={{ gap: 14 }}>
        <div>
          <label className="label" htmlFor="j-name">Name</label>
          <input id="j-name" className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="j-email">Email</label>
          <input id="j-email" className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </div>
        <div style={{ gridColumn: "1 / -1" }}>
          <label className="label" htmlFor="j-note">What are you trying to decide? (optional)</label>
          <textarea
            id="j-note"
            className="input"
            style={{ minHeight: 90, resize: "vertical" }}
            value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value })}
            placeholder="For example: we close in three weeks. No street address here, please; if we go ahead we ask for it by email."
          />
        </div>
      </div>
      {state === "error" && <p className="journey-error">{error}</p>}
      <button type="submit" className="btn btn-accent" disabled={state === "sending"}>
        {state === "sending" ? "Sending…" : "Send the request"} <span className="arrow">→</span>
      </button>
    </form>
  );
}
