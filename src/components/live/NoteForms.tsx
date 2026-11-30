"use client";

import * as React from "react";

type State = { state: "idle" | "busy" | "done" | "error"; text?: string };
const KINDS = [
  ["flood", "Water (rain, river, tide)"],
  ["heat", "Heat"],
  ["wind", "Wind"],
  ["winter", "Snow or ice"],
  ["ground", "Ground (cracks, settling)"],
  ["fire", "Smoke or fire"],
  ["other", "Something else"],
] as const;

async function send(url: string, body: unknown): Promise<State> {
  try {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    return res.ok ? { state: "done" } : { state: "error", text: j.error ?? "That didn't save." };
  } catch {
    return { state: "error", text: "That didn't send. Check your connection and try again." };
  }
}

/**
 * "I built something" and "Tell us what you saw". Both go into the home record
 * with the next update: a project changes what the models take; what you saw
 * never changes a reading, it checks one (HOME-PORTAL.md §4).
 */
export function NoteForms({ post, catalog }: { post: { projects: string; observations: string } | null; catalog: { id: string; name: string }[] }) {
  const today = new Date().toISOString().slice(0, 10);
  const [built, setBuilt] = React.useState<State>({ state: "idle" });
  const [saw, setSaw] = React.useState<State>({ state: "idle" });

  async function onBuilt(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!post) return;
    const f = new FormData(e.currentTarget);
    setBuilt({ state: "busy" });
    const r = await send(post.projects, { project: f.get("project"), built_on: f.get("built_on"), proof: f.get("proof"), note: f.get("note") || undefined });
    setBuilt(r.state === "done" ? { state: "done", text: "Saved. It shows above, and the models take it with your next update." } : r);
    if (r.state === "done") setTimeout(() => location.reload(), 900);
  }
  async function onSaw(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!post) return;
    const form = e.currentTarget;
    const f = new FormData(form);
    setSaw({ state: "busy" });
    const r = await send(post.observations, { seen_on: f.get("seen_on"), kind: f.get("kind"), what: f.get("what") });
    setSaw(r.state === "done" ? { state: "done", text: "Thank you. We'll put it next to what the models said for that day." } : r);
    if (r.state === "done") form.reset();
  }

  const off = !post;
  return (
    <div className="lv-two">
      <form className="hx-card lv-form" onSubmit={onBuilt} aria-labelledby="lv-built">
        <h3 id="lv-built">I built something</h3>
        <label>Project
          <select name="project" required disabled={off} defaultValue="">
            <option value="" disabled>Pick one</option>
            {catalog.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label>Finished on <input type="date" name="built_on" required max={today} defaultValue={today} disabled={off} /></label>
        <label>Proof you have
          <select name="proof" defaultValue="none" disabled={off}>
            <option value="none">None yet</option>
            <option value="photo">A photo</option>
            <option value="receipt">A receipt</option>
            <option value="permit">A permit</option>
            <option value="inspected">An inspection</option>
          </select>
        </label>
        <label>Anything to add (size, where) <input name="note" maxLength={300} disabled={off} /></label>
        <button className="btn btn-accent btn-sm" disabled={off || built.state === "busy" || built.state === "done"}>{built.state === "busy" ? "Saving…" : "Add it to my house"}</button>
        {off && <p className="lv-sub">On your own house this adds the project to your home record.</p>}
        {built.text && <p className="lv-sub" role="status" style={{ color: built.state === "error" ? "var(--accent)" : undefined }}>{built.text}</p>}
      </form>

      <form className="hx-card lv-form" onSubmit={onSaw} aria-labelledby="lv-saw">
        <h3 id="lv-saw">Tell us what you saw</h3>
        <p className="lv-sub">Water at the step, a fence down, a hot bedroom. Each one checks our models at your house, and a mismatch is shown, not hidden.</p>
        <label>On <input type="date" name="seen_on" required max={today} defaultValue={today} disabled={off} /></label>
        <label>About
          <select name="kind" defaultValue="flood" disabled={off}>
            {KINDS.map(([k, w]) => <option key={k} value={k}>{w}</option>)}
          </select>
        </label>
        <label>What you saw <textarea name="what" required minLength={3} maxLength={1000} rows={3} disabled={off} /></label>
        <button className="btn btn-sm" disabled={off || saw.state === "busy"}>{saw.state === "busy" ? "Sending…" : "Send"}</button>
        {off && <p className="lv-sub">On your own house this goes into your home record.</p>}
        {saw.text && <p className="lv-sub" role="status" style={{ color: saw.state === "error" ? "var(--accent)" : undefined }}>{saw.text}</p>}
      </form>
    </div>
  );
}
