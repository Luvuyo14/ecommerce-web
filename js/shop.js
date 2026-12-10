import { api } from './api.js';
import { formatMoney } from './format.js';
import { el, showMessage } from './ui.js';
import { showApiStatus } from './status.js';
import('./js/shop.js').catch(e => console.log(e.message))

const PAGE_SIZE = 8; // products per page

const form = document.getElementById('search-form');
const input = document.getElementById('search-input');
const clearButton = document.getElementById('clear-search');
const productList = document.getElementById('products');
const pagination = document.getElementById('pagination');
const prevButton = document.getElementById('prev-page');
const nextButton = document.getElementById('next-page');
const pageInfo = document.getElementById('page-info');

// ---------- the state lives in the address bar: ?search=mouse&page=2 ----------

function readState() {
  const params = new URLSearchParams(window.location.search);
  const page = Number.parseInt(params.get('page'), 10);

  return {
    search: (params.get('search') ?? '').trim().slice(0, 100),
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

// Changes the address bar WITHOUT reloading the page.
// pushState adds a Back-button entry; replaceState quietly fixes the current one.
function writeState(state, { replace = false } = {}) {
  const params = new URLSearchParams();
  if (state.search) params.set('search', state.search);
  if (state.page > 1) params.set('page', String(state.page));

  const query = params.toString();
  const url = query ? `?${query}` : window.location.pathname;
  window.history[replace ? 'replaceState' : 'pushState'](null, '', url);
}

// ---------- drawing ----------

function productCard(product) {
  const card = el('article', 'card');

  const title = el('h2');
  const link = el('a', 'card-link', product.name);
  link.href = `product.html?id=${encodeURIComponent(product.id)}`;
  title.append(link);

  const inStock = product.stock > 0;

  card.append(
    title,
    el('p', 'description', product.description),
    el('p', 'price', formatMoney(product.price_cents)),
    el('p', inStock ? 'stock' : 'stock stock-out', inStock ? `${product.stock} in stock` : 'Out of stock')
  );

  return card;
}

function showPagination(info) {
  pagination.hidden = info.totalPages <= 1;
  pageInfo.textContent = `Page ${info.page} of ${info.totalPages}`;
  prevButton.disabled = info.page <= 1;
  nextButton.disabled = info.page >= info.totalPages;
}

// ---------- loading ----------

let latestRequest = 0; // a number for every request, so old answers can be ignored

async function load(state) {
  const requestId = (latestRequest += 1);

  input.value = state.search;
  clearButton.hidden = !state.search;

  // The free server sleeps when nobody visits, so the first call can be slow.
  const slowTimer = setTimeout(() => {
    if (requestId === latestRequest) {
      showMessage('Waking up the server... the free plan can take up to a minute.');
    }
  }, 3000);

  const params = new URLSearchParams({ limit: String(PAGE_SIZE), page: String(state.page) });
  if (state.search) params.set('search', state.search);

  try {
    const result = await api(`/products?${params}`);
    clearTimeout(slowTimer);

    // A newer search started while we waited, so this answer is out of date.
    if (requestId !== latestRequest) return;

    const { data, pagination: info } = result;

    // Someone typed ?page=99 but there are only 3 pages: go to the last page.
    if (data.length === 0 && info.total > 0 && state.page > info.totalPages) {
      const fixed = { ...state, page: info.totalPages };
      writeState(fixed, { replace: true });
      load(fixed);
      return;
    }

    productList.replaceChildren(...data.map(productCard));
    showPagination(info);

    if (data.length === 0) {
      showMessage(state.search ? `No products match "${state.search}".` : 'There are no products yet.');
    } else if (state.search) {
      showMessage(`${info.total} result${info.total === 1 ? '' : 's'} for "${state.search}"`);
    } else {
      showMessage('');
    }
  } catch (error) {
    clearTimeout(slowTimer);
    if (requestId !== latestRequest) return;

    productList.replaceChildren();
    pagination.hidden = true;
    showMessage(error.message);
  }
}

// ---------- what the visitor can do ----------

// Change the address bar, then load what it now says.
function go(state) {
  writeState(state);
  load(state);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

form.addEventListener('submit', (event) => {
  event.preventDefault(); // do not reload the page
  go({ search: input.value.trim(), page: 1 });
});

clearButton.addEventListener('click', () => go({ search: '', page: 1 }));

prevButton.addEventListener('click', () => {
  const state = readState();
  go({ ...state, page: Math.max(1, state.page - 1) });
});

nextButton.addEventListener('click', () => {
  const state = readState();
  go({ ...state, page: state.page + 1 });
});

// The Back and Forward buttons
window.addEventListener('popstate', () => load(readState()));

showApiStatus();
load(readState());