"use client";

import { useState, useSyncExternalStore } from "react";

const noop = () => () => {};
const hasShareSheet = () => typeof navigator.share === "function";

/**
 * Sending a link: copy it, open an email or a text with the words filled in,
 * or the phone's own share sheet. The site sends nothing itself: the link goes
 * from the buyer's own email or phone, to whoever they choose.
 */
export function ShareActions({ url, subject, body, mailto, sms }: { url: string; subject: string; body: string; mailto: string; sms: string }) {
  const [copied, setCopied] = useState(false);
  // The phone's share sheet, where the browser has one; never on the server render.
  const canShare = useSyncExternalStore(noop, hasShareSheet, () => false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      /* the field is selectable by hand */
    }
  };
  return (
    <>
      <div className="sh-link">
        <input className="input" readOnly value={url} aria-label="The link" onFocus={(e) => e.currentTarget.select()} />
        <button type="button" className="btn btn-sm btn-accent" onClick={copy} aria-live="polite">
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <div className="sh-btns">
        <a className="btn btn-sm" href={mailto}>Email it</a>
        <a className="btn btn-sm" href={sms}>Text it</a>
        {canShare && (
          <button type="button" className="btn btn-sm" onClick={() => navigator.share({ title: subject, text: body.replace(url, "").trim(), url }).catch(() => {})}>
            Share…
          </button>
        )}
      </div>
    </>
  );
}
