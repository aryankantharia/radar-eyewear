export function orderTotals(subtotal: number) {
  const rounded = Math.round(subtotal * 100) / 100;
  const shipping = rounded === 0 || rounded >= 14400 ? 0 : 768;
  const tax = Math.round(rounded * 8) / 100;
  return {subtotal: rounded, shipping, tax, total: Math.round((rounded + shipping + tax) * 100) / 100};
}
export function validateTestPayment(card: string, expiry: string, cvc: string, now = new Date()): string | null {
  const digits = card.replace(/\s/g, '');
  if(digits === '4000000000000002') return 'Test payment declined. Use 4242 4242 4242 4242 to simulate success.';
  if(digits !== '4242424242424242') return 'Use the demo card 4242 4242 4242 4242. Never enter a real card.';
  if(!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)) return 'Enter expiry as MM/YY.';
  const [month, year] = expiry.split('/').map(Number);
  if(new Date(2000 + year, month, 1) <= now) return 'This test expiry is in the past.';
  if(!/^\d{3}$/.test(cvc)) return 'Enter a 3-digit test CVC.';
  return null;
}
