// Display-only copy of the price rules. The server (Supabase `settings` table)
// is the source of truth and recalculates every total before charging.
export const MINI_PRICE_CENTS = 9900;
export const DELIVERY_FEE_CENTS = 1000;
export const TIP_OPTIONS_CENTS = [0, 500, 1000, 1500] as const;
export const MAX_MESSAGE_LENGTH = 140;

export function orderTotalCents(tipCents: number): number {
  return MINI_PRICE_CENTS + DELIVERY_FEE_CENTS + Math.max(0, Math.round(tipCents));
}

export function formatUSD(cents: number): string {
  const dollars = cents / 100;
  return `$${Number.isInteger(dollars) ? dollars : dollars.toFixed(2)}`;
}
