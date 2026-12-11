// Prices are typed in rand (249.99) but stored and sent in cents (24999).
const MAX_PRICE_CENTS = 100_000_000; // the same limit as the API

// "249.99", "249,99" or "250" becomes cents. Gives { cents } or { error }.
// We split the text instead of multiplying decimals, because computers make
// tiny mistakes with numbers like 0.1 + 0.2.
export function parsePrice(text) {
  const clean = String(text).trim().replace(',', '.');

  if (!/^\d+(\.\d{1,2})?$/.test(clean)) {
    return { error: 'Enter a price like 249.99.' };
  }

  const [rand, decimals = ''] = clean.split('.');
  const cents = Number(rand) * 100 + Number(decimals.padEnd(2, '0'));

  if (!Number.isSafeInteger(cents) || cents > MAX_PRICE_CENTS) {
    return { error: 'That price is too high.' };
  }

  return { cents };
}

// 24999 becomes "249.99", for filling in the edit form. (Display only.)
export function priceToInput(cents) {
  return (cents / 100).toFixed(2);
}