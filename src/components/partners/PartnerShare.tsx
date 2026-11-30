import type { ReferringPartner } from "@/lib/partners/rules";

// Not ticked by default (map-first brief §7: nothing pre-ticked). Status only:
// the partner is told the day the report is ready, never what it says. The
// wording is the consent line from legal/research2 C2, P3; the buyer turns it
// off from /account/reports (api/reports/[id]/partner-off).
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
        The price is the same for everyone, and nobody is paid for recommending us.
      </p>
      <label className="buy-agree">
        <input type="checkbox" name="share_with_partner" value="yes" />
        <span>
          Tell {who} when my report is ready. They will see my first name and the date only, not the report. I can
          turn this off at any time.
        </span>
      </label>
    </div>
  );
}
