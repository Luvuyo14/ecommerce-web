import { el } from './ui.js';
import { formatMoney } from './format.js';
import { getToken } from './session.js';
import { getOrders } from './orders.js';
import { statusBadge, formatDate } from './order-ui.js';
import { loginUrl } from './page.js';
import { showApiStatus } from './status.js';

const PAGE_SIZE = 10;

const container = document.getElementById('orders');
const pager = document.getElementById('pager');
const messageBox = document.getElementById('message');

function say(text, isError = false) {
  messageBox.textContent = text;
  messageBox.classList.toggle('message-error', isError);
}

// orders.html?page=2  gives 2. Anything else gives 1.
function readPage() {
  const page = Number.parseInt(new URLSearchParams(window.location.search).get('page'), 10);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

function renderLoggedOut() {
  const link = el('a', 'button', 'Log in');
  link.href = loginUrl();

  const box = el('div', 'empty');
  box.append(el('p', null, 'Please log in to see your orders.'), link);
  container.replaceChildren(box);
  pager.hidden = true;
}

function orderRow(order) {
  const link = el('a', 'cart-name', `Order #${order.id}`);
  link.href = `order.html?id=${encodeURIComponent(order.id)}`;

  const info = el('div');
  info.append(link, el('p', 'cart-unit', formatDate(order.created_at)));

  const row = el('article', 'order-row');
  row.append(info, statusBadge(order.status), el('p', 'line-total', formatMoney(order.total_cents)));
  return row;
}

// Previous and Next are normal links, so every page of orders has its own address.
function renderPager(info) {
  pager.hidden = info.totalPages <= 1;

  const parts = [];

  if (info.page > 1) {
    const previous = el('a', 'button secondary', 'Previous');
    previous.href = `orders.html?page=${info.page - 1}`;
    parts.push(previous);
  }

  parts.push(el('span', null, `Page ${info.page} of ${info.totalPages}`));

  if (info.page < info.totalPages) {
    const next = el('a', 'button secondary', 'Next');
    next.href = `orders.html?page=${info.page + 1}`;
    parts.push(next);
  }

  pager.replaceChildren(...parts);
}

async function load() {
  if (!getToken()) {
    renderLoggedOut();
    return;
  }

  // The free server sleeps when nobody visits, so the first call can be slow.
  const slowTimer = setTimeout(
    () => say('Waking up the server... the free plan can take up to a minute.'),
    3000
  );

  try {
    const result = await getOrders(readPage(), PAGE_SIZE);
    clearTimeout(slowTimer);
    say('');

    const { data, pagination } = result;

    // Someone typed ?page=99 but there are fewer pages: go to the last one.
    if (data.length === 0 && pagination.total > 0) {
      window.location.replace(`orders.html?page=${pagination.totalPages}`);
      return;
    }

    if (data.length === 0) {
      const link = el('a', 'button', 'Browse the shop');
      link.href = 'index.html';

      const box = el('div', 'empty');
      box.append(el('p', null, 'You have not placed any orders yet.'), link);
      container.replaceChildren(box);
      pager.hidden = true;
      return;
    }

    container.replaceChildren(...data.map(orderRow));
    renderPager(pagination);
  } catch (error) {
    clearTimeout(slowTimer);

    if (error.status === 401) {
      renderLoggedOut();
      say('Your session has ended. Please log in again.', true);
      return;
    }

    container.replaceChildren();
    pager.hidden = true;
    say(error.message, true);
  }
}

showApiStatus();
load();