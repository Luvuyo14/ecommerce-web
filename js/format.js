import { CURRENCY, LOCALE } from './config.js';

const formatter = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: CURRENCY });

// 24999 (cents) becomes a price for people to read. Display only!
export function formatMoney(cents) {
  return formatter.format(cents / 100);
}