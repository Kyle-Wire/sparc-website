import type { ReferringPartner } from "@/lib/partners/rules";

// Not ticked by default (map-first brief §7: nothing pre-ticked). Status only:
// the partner is told the day the report is ready, never what it says.
export function PartnerShare({ partner }: { partner: ReferringPartner }) {
  const who = partner.shownAs ?? "the professional whose link you followed";
  return (
    <div className="buy-partner">
      <p className="buy-hint" style={{ margin: 0 }}>
        {partner.shownAs ? (
          <>
            Suggested by <strong>{partner.shownAs}</strong>.{" "}
          </>
        ) : (
          <>You came through a partner&apos;s link. </>
        )}
        The price is the same for everyone, and we pay partners nothing.
      </p>
      <label className="buy-agree">
        <input type="checkbox" name="share_with_partner" value="yes" />
        <span>
          Let {who} know my first name and the day my report is ready. They never see the report, the address or any
          finding unless I send it to them myself.
        </span>
      </label>
    </div>
  );
}
