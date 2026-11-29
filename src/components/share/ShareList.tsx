import { audienceLabel, mailtoHref, shareLine, shareMessage, shareState, smsHref, type ShareRow } from "@/lib/share/shares";
import { ShareActions } from "./ShareActions";

export interface ShareItem {
  row: ShareRow;
  /** The full link, or null when sharing is not set up here. */
  url: string | null;
  /** Where the buyer previews what this link shows. */
  previewHref: string;
  /** POST target that turns it off, or null in the demo. */
  offAction: string | null;
}

/** The buyer's links for one house: live ones first, each with its send buttons and a way to turn it off. */
export function ShareList({ items, address, highlight, now = new Date() }: { items: ShareItem[]; address: string; highlight?: string | null; now?: Date }) {
  const sorted = [...items].sort((a, b) => Number(shareState(b.row, now) === "live") - Number(shareState(a.row, now) === "live"));
  return (
    <ul className="sh-list">
      {sorted.map(({ row, url, previewHref, offAction }) => {
        const st = shareState(row, now);
        const msg = url ? shareMessage(url, { recipient: row.recipient, address: row.show_house ? address : null, allowFull: row.allow_full }) : null;
        const isNew = highlight === row.id;
        return (
          <li key={row.id} data-state={st} data-new={isNew || undefined} id={isNew ? "made" : undefined}>
            <div className="sh-who">
              <b>{row.recipient ?? audienceLabel(row.audience)}</b>
              {row.recipient && <span style={{ fontSize: 13, color: "var(--muted)" }}>{audienceLabel(row.audience)}</span>}
              {isNew && <span className="sh-done">New link ready to send</span>}
            </div>
            <div className="sh-line">{shareLine(row, now)}</div>
            {st === "live" && url && msg && (
              <ShareActions url={url} subject={msg.subject} body={msg.body} mailto={mailtoHref("", msg)} sms={smsHref(msg)} />
            )}
            {st === "live" && (
              <div className="sh-btns">
                <a className="btn btn-sm btn-ghost" href={previewHref}>See what they see</a>
                {offAction ? (
                  <form method="post" action={offAction}>
                    <button className="btn btn-sm btn-ghost" type="submit">Turn off</button>
                  </form>
                ) : (
                  <button className="btn btn-sm btn-ghost" type="button" disabled>Turn off</button>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
