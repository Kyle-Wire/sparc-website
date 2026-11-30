import { LOT_BANDS, REPORT, formatPrice } from "@/lib/payments/catalog";

/**
 * How big the lot is, on /report/buy (migration 0026, CHI D85; Kyle, 30
 * November 2026). A normal house is the first choice and costs nothing more.
 * Lots over 2 acres are offered only once their Stripe Prices are set
 * (`offered`); over 100 acres is shown but cannot be picked, so the buyer
 * learns it before saving a card. The server checks the same choices.
 */
export function LotSizeField({ offered }: { offered: boolean }) {
  return (
    <fieldset className="buy-facts" aria-describedby="b-lot-hint">
      <legend className="label">How big is the lot?</legend>
      <div className="buy-lang">
        {LOT_BANDS.map((b, i) => {
          const sold = b.feeCents !== null && (b.band === "standard" || offered);
          const price = b.feeCents === null ? "not offered yet" : `${formatPrice(REPORT.priceCents + b.feeCents)}`;
          return (
            <label key={b.band} className="buy-agree">
              <input type="radio" name="lot" value={b.band} defaultChecked={i === 0} disabled={!sold} />
              <span>
                {b.label} · {sold || b.feeCents === null ? price : "opening soon"}
              </span>
            </label>
          );
        })}
      </div>
      <p id="b-lot-hint" className="buy-hint">
        Most houses are well under 2 acres (a typical suburban lot is a quarter acre). Your maps show your house, the
        houses beside it and the street; a lot over 2 acres gets the whole lot instead, with a flood and wind model of
        its own, which is why it costs more. If the lot turns out smaller than you picked, we charge the smaller
        price.
      </p>
    </fieldset>
  );
}
