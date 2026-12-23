export const CURRENCIES = [
  { code: "XOF", label: "FCFA", decimals: 0 },
  { code: "EUR", label: "€", decimals: 2 },
  { code: "USD", label: "$", decimals: 2 },
  { code: "GBP", label: "£", decimals: 2 },
] as const;

export type CurrencyCode = (typeof CURRENCIES)[number]["code"];

export const DEFAULT_CURRENCY: CurrencyCode = "XOF";

function currencyInfo(code: string) {
  return CURRENCIES.find((c) => c.code === code);
}

/** Lit une saisie libre (« 3 500 », « 12,50 ») ; null si vide ou invalide. */
export function parsePrice(input: string): number | null {
  const cleaned = input.replace(/[\s\u202F\u00A0]/g, "").replace(",", ".");
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Garde seulement chiffres, espaces et un séparateur décimal pendant la saisie. */
export function sanitizePriceInput(input: string): string {
  const s = input.replace(/[^\d\s,.]/g, "").replace(".", ",");
  const [int, ...rest] = s.split(",");
  return rest.length ? `${int},${rest.join("").slice(0, 2)}` : int;
}

/** Affichage à la française : « 3 500 FCFA », « 12,50 € ». */
export function formatPrice(amount: number, code: string): string {
  const info = currencyInfo(code);
  const decimals = info ? info.decimals : 2;
  const fixed = amount.toFixed(Number.isInteger(amount) ? 0 : decimals);
  const [int, dec] = fixed.split(".");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, "\u202F");
  return `${grouped}${dec ? `,${dec}` : ""}\u00A0${info ? info.label : code}`;
}
