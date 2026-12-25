/** What prices are in. Keep in step with the check on museums.currency in the migrations. */
export const CURRENCIES = [
  { code: "USD", name: "US dollar" },
  { code: "EUR", name: "Euro" },
  { code: "GBP", name: "Pound sterling" },
  { code: "CHF", name: "Swiss franc" },
  { code: "CAD", name: "Canadian dollar" },
  { code: "AUD", name: "Australian dollar" },
  { code: "JPY", name: "Japanese yen" },
  { code: "MAD", name: "Moroccan dirham" },
  { code: "SEK", name: "Swedish krona" },
  { code: "NOK", name: "Norwegian krone" },
  { code: "DKK", name: "Danish krone" },
  { code: "PLN", name: "Polish złoty" },
  { code: "INR", name: "Indian rupee" },
  { code: "BRL", name: "Brazilian real" },
  { code: "MXN", name: "Mexican peso" },
  { code: "ZAR", name: "South African rand" },
] as const;
export type Currency = (typeof CURRENCIES)[number]["code"];

export const isCurrency = (value: unknown): value is Currency => CURRENCIES.some((c) => c.code === value);

/** "$1,200", "€1,200.50", "MAD 1,200": whole amounts without decimals. */
export function formatPrice(price: number, currency: string) {
  const code = isCurrency(currency) ? currency : "USD";
  const decimals = Number.isInteger(price) || code === "JPY" ? 0 : 2;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: code,
    maximumFractionDigits: decimals,
    minimumFractionDigits: decimals,
  })
    .format(price)
    .replace(/\u00a0/g, " ");
}
