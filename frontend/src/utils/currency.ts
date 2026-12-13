export const CURRENCY = 'INR' as const;
export const DEMO_USD_TO_INR = 96;

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: CURRENCY,
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatInr(value: number): string {
  return inrFormatter.format(value);
}
