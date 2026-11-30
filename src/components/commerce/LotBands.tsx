import { LOT_BANDS, REPORT, formatPrice } from "@/lib/payments";

/**
 * The price by lot size (Kyle, 30 Nov 2026, CHI D85): bigger lots get a model
 * of their own and are read by hand as a new place. Bands over 2 acres read
 * "opening soon" until their Stripe Prices are set (lotSizesEnabled()).
 * Shown only in open sale, on /pricing and /start.
 */
export function LotBands({ open, caption = "By lot size" }: { open: boolean; caption?: string }) {
  return (
    <table className="lot-bands" style={{ fontSize: 13, color: "var(--ink-2)", borderCollapse: "collapse", margin: "4px 0 8px" }}>
      <caption style={{ textAlign: "left", fontWeight: 600, color: "var(--ink)", paddingBottom: 4 }}>{caption}</caption>
      <tbody>
        {LOT_BANDS.map((b) => (
          <tr key={b.band}>
            <th scope="row" style={{ textAlign: "left", fontWeight: 400, padding: "2px 16px 2px 0" }}>{b.label}</th>
            <td style={{ padding: "2px 0" }}>
              {b.feeCents === null
                ? "not offered yet"
                : b.feeCents === 0 || open
                  ? formatPrice(REPORT.priceCents + b.feeCents)
                  : `${formatPrice(REPORT.priceCents + b.feeCents)}, opening soon`}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
