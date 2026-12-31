/** Signs that stand for one currency only. "$", "¥" and "kr" do not. */
const CURRENCY_SIGNS: Record<string, RegExp> = {
  AUD: /(?<!\p{L})AU?\$/u,
  CAD: /(?<!\p{L})CA?\$/u,
  CZK: /Kč/i,
  EUR: /€|(?<!\p{L})(euros?|євро|евро)(?!\p{L})/iu,
  GBP: /£/,
  ILS: /₪/,
  INR: /₹/,
  PLN: /(?<!\p{L})zł(?!\p{L})/iu,
  UAH: /₴|(?<!\p{L})(грн|гривень|гривні|hryvnias?)(?!\p{L})/iu,
  USD: /(?<!\p{L})US ?\$|(?<!\p{L})US dollars?(?!\p{L})/iu,
};

/** Whether a quote names the currency, by its code or a sign of its own. */
export function namesCurrency(quote: string, code: string): boolean {
  if (CURRENCY_SIGNS[code]?.test(quote)) return true;
  return new RegExp(`(?<!\\p{L})${code}(?!\\p{L})`, "u").test(quote);
}

const NUMBER = /\d{1,3}(?:[ .,'’\u00a0\u202f]\d{3})+(?!\d)(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?/gu;
const THOUSANDS = /\d\s?(?:[kк](?!\p{L})|тис|тыс|tys)/iu;

/** Whether a quote has this amount, written in full or in thousands. */
export function hasAmount(quote: string, amount: number): boolean {
  const inThousands = THOUSANDS.test(quote);
  return [...quote.matchAll(NUMBER)].some(([written]) => {
    // 50.000 can mean fifty thousand or fifty, so both readings are possible.
    const decimal = Number(written.replace(",", "."));
    const grouped = Number(
      written.replace(/[ .,'’\u00a0\u202f](?=\d{3})/g, "").replace(",", "."),
    );
    return [decimal, grouped].some(
      (value) => value === amount || (inThousands && value * 1000 === amount),
    );
  });
}
