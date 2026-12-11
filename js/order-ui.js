import { el } from './ui.js';
import { LOCALE } from './config.js';

const LABELS = {
  pending: 'Pending payment',
  paid: 'Paid',
  cancelled: 'Cancelled',
  failed: 'Failed',
};

// A small coloured label for an order's status.
// The label text is set with textContent. The class name only ever comes from our own list.
export function statusBadge(status) {
  const known = Object.hasOwn(LABELS, status);
  return el('span', `status status-${known ? status : 'unknown'}`, known ? LABELS[status] : String(status));
}

const dateFormatter = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium', timeStyle: 'short' });

export function formatDate(iso) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : dateFormatter.format(date);
}