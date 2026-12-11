import { el } from './ui.js';
import { formatMoney } from './format.js';
import { getToken, getUser } from './session.js';
import { statusBadge, formatDate } from './order-ui.js';
import { parsePrice, priceToInput } from './money.js';
import { loginUrl } from './page.js';
import { showApiStatus } from './status.js';
import { setBusy } from './form.js';
import * as admin from './admin-api.js';

const gate = document.getElementById('admin-gate');
const app = document.getElementById('admin-app');
const messageBox = document.getElementById('message');

const SECTIONS = ['overview', 'products', 'orders'];
const PRODUCTS_PAGE_SIZE = 10;
const ORDERS_PAGE_SIZE = 10;
const MAX_STOCK = 1_000_000; // the same limit as the API

const panels = Object.fromEntries(
  SECTIONS.map((name) => [name, document.getElementById(`panel-${name}`)])
);

function say(text, isError = false) {
  messageBox.textContent = text;
  messageBox.classList.toggle('message-error', isError);
}

function linkButton(label, href) {
  const link = el('a', 'button', label);
  link.href = href;
  return link;
}

// ---------- who may be here ----------
// Hiding things in the page is only for convenience. The real lock is the API:
// every admin door checks the token and the role, whatever this page shows.

function showGate(text, link) {
  app.hidden = true;
  gate.hidden = false;

  const box = el('div', 'empty');
  box.append(el('p', null, text), link);
  gate.replaceChildren(box);
}

// Returns true when the error was "not logged in" or "not an admin" and the gate was shown.
function handleGateError(error) {
  if (error.status === 401) {
    showGate('Your session has ended. Please log in again.', linkButton('Log in', loginUrl()));
    return true;
  }
  if (error.status === 403) {
    showGate(
      'The server says this account is not an administrator, so it refused. ' +
        'Hiding buttons in a page is only for convenience: the server is the real lock.',
      linkButton('Back to the shop', 'index.html')
    );
    return true;
  }
  return false;
}

// ---------- small building blocks ----------

// A label with an input (or a text area) under it. Gives back the wrapper and the input.
function field(id, labelText, { value = '', type = 'text', multiline = false, hint = '' } = {}) {
  const wrapper = el('div', 'field');
  const label = el('label', null, labelText);
  label.htmlFor = id;

  const input = multiline ? el('textarea') : el('input');
  input.id = id;
  if (multiline) {
    input.rows = 3;
  } else {
    input.type = type;
  }
  input.value = value;

  wrapper.append(label, input);
  if (hint) wrapper.append(el('p', 'hint', hint));
  return { wrapper, input };
}

// Previous and Next buttons for a page of results. onPage gets the page to go to.
function buildPager(info, onPage) {
  const nav = el('nav', 'pagination');
  nav.setAttribute('aria-label', 'Pages');
  nav.hidden = info.totalPages <= 1;

  const previous = el('button', 'secondary', 'Previous');
  previous.type = 'button';
  previous.disabled = info.page <= 1;
  previous.addEventListener('click', () => onPage(info.page - 1));

  const next = el('button', 'secondary', 'Next');
  next.type = 'button';
  next.disabled = info.page >= info.totalPages;
  next.addEventListener('click', () => onPage(info.page + 1));

  nav.append(previous, el('span', null, `Page ${info.page} of ${info.totalPages}`), next);
  return nav;
}

// The same checks the API makes, so each mistake gets a friendly answer straight away.
function checkDetails(name, description, priceText) {
  if (!name) return { error: 'Enter a name.' };
  if (name.length > 200) return { error: 'The name must be 200 characters or fewer.' };
  if (description.length > 5000) return { error: 'The description must be 5000 characters or fewer.' };

  const price = parsePrice(priceText);
  if (price.error) return { error: price.error };

  return { name, description, price_cents: price.cents };
}

function checkStock(text) {
  const clean = text.trim();
  if (!/^\d+$/.test(clean)) return { error: 'Stock must be a whole number, 0 or more.' };

  const stock = Number(clean);
  if (stock > MAX_STOCK) return { error: `Stock cannot be more than ${MAX_STOCK}.` };

  return { stock };
}

// ---------- Overview ----------

function statCard(label, value, note) {
  const card = el('div', 'stat-card');
  card.append(el('p', 'stat-label', label), el('p', 'stat-value', value));
  if (note) card.append(el('p', 'hint', note));
  return card;
}

async function loadOverview() {
  const panel = panels.overview;
  panel.replaceChildren(el('p', 'message', 'Loading...'));

  try {
    // Three questions that do not depend on each other, asked at the same time
    const [statsAnswer, lowAnswer, refundAnswer] = await Promise.all([
      admin.getStats(),
      admin.getLowStock(5),
      admin.getPayments('needs_refund'),
    ]);

    // All the money figures come from the API. The browser does not add anything up.
    const stats = statsAnswer.data;
    const orders = stats.orders.by_status;
    const totalOrders =
      orders.pending.count + orders.paid.count + orders.cancelled.count + orders.failed.count;

    const cards = el('div', 'stat-grid');
    cards.append(
      statCard(
        'Paid revenue',
        formatMoney(stats.revenue.total_paid_cents),
        `${formatMoney(stats.revenue.last_30_days_cents)} in the last 30 days`
      ),
      statCard(
        'Orders',
        String(totalOrders),
        `${orders.paid.count} paid, ${orders.pending.count} pending, ${orders.cancelled.count} cancelled`
      ),
      statCard('Customers', String(stats.users.customers)),
      statCard(
        'Products in the shop',
        String(stats.products.active),
        `${stats.products.hidden} hidden, ${stats.products.out_of_stock} out of stock`
      )
    );

    // Payments that arrived but could not be applied to an order
    const refunds = refundAnswer.data;
    let refundBlock;

    if (refunds.length === 0) {
      refundBlock = el('p', 'message', 'No payments need attention.');
    } else {
      const list = el('ul', 'plain-list');
      list.append(
        ...refunds.map((payment) =>
          el(
            'li',
            null,
            `${payment.reference} · ${payment.user_email} · ${formatMoney(payment.amount_cents)}`
          )
        )
      );

      refundBlock = el('div', 'alert-box');
      refundBlock.append(
        el(
          'p',
          null,
          'These payments arrived, but could not be applied to their orders. ' +
            'Refunds are not built into this shop yet, so handle them in your Paystack dashboard.'
        ),
        list
      );
    }

    // Products that are running out
    const low = lowAnswer.data;
    let lowBlock;

    if (low.length === 0) {
      lowBlock = el('p', 'message', 'Nothing is running low.');
    } else {
      lowBlock = el('ul', 'plain-list');
      lowBlock.append(...low.map((product) => el('li', null, `${product.name}: ${product.stock} left`)));
    }

    panel.replaceChildren(
      cards,
      el('h3', 'panel-title', 'Payments that need attention'),
      refundBlock,
      el('h3', 'panel-title', 'Running low (5 or fewer)'),
      lowBlock
    );
  } catch (error) {
    if (!handleGateError(error)) {
      panel.replaceChildren(el('p', 'message message-error', error.message));
    }
  }
}

// ---------- Products ----------

let productsPage = 1;

function addProductForm() {
  const box = el('details', 'add-product');
  box.append(el('summary', null, 'Add a product'));

  const form = el('form', 'auth-form compact');
  form.noValidate = true;

  const name = field('new-name', 'Name');
  const description = field('new-description', 'Description', { multiline: true });
  const price = field('new-price', 'Price (rand)', { hint: 'For example 249.99' });
  const stock = field('new-stock', 'Starting stock', { value: '0', type: 'number' });
  stock.input.min = '0';

  const visibleLabel = el('label', 'checkbox');
  const visibleBox = el('input');
  visibleBox.type = 'checkbox';
  visibleBox.checked = true;
  visibleLabel.append(visibleBox, ' Show it in the shop right away');

  const errorLine = el('p', 'form-error');
  errorLine.setAttribute('role', 'alert');

  const submit = el('button', null, 'Add product');
  submit.type = 'submit';

  form.append(name.wrapper, description.wrapper, price.wrapper, stock.wrapper, visibleLabel, errorLine, submit);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorLine.textContent = '';

    const details = checkDetails(name.input.value.trim(), description.input.value.trim(), price.input.value);
    if (details.error) {
      errorLine.textContent = details.error;
      return;
    }

    const startingStock = checkStock(stock.input.value);
    if (startingStock.error) {
      errorLine.textContent = startingStock.error;
      return;
    }

    setBusy(submit, true, 'Adding...');

    try {
      await admin.createProduct({
        name: details.name,
        description: details.description,
        price_cents: details.price_cents,
        stock: startingStock.stock,
        is_active: visibleBox.checked,
      });

      say(`"${details.name}" was added.`);
      productsPage = 1;
      await loadProducts();
    } catch (error) {
      if (!handleGateError(error)) errorLine.textContent = error.message;
      setBusy(submit, false);
    }
  });

  box.append(form);
  return box;
}

// The form for changing a product's name, description and price
function editForm(product, close) {
  const form = el('form', 'auth-form compact');
  form.noValidate = true;

  const name = field(`edit-name-${product.id}`, 'Name', { value: product.name });
  const description = field(`edit-description-${product.id}`, 'Description', {
    value: product.description,
    multiline: true,
  });
  const price = field(`edit-price-${product.id}`, 'Price (rand)', {
    value: priceToInput(product.price_cents),
    hint: 'For example 249.99',
  });

  const errorLine = el('p', 'form-error');
  errorLine.setAttribute('role', 'alert');

  const save = el('button', null, 'Save changes');
  save.type = 'submit';

  const cancel = el('button', 'secondary', 'Cancel');
  cancel.type = 'button';
  cancel.addEventListener('click', close);

  const buttons = el('div', 'cart-actions');
  buttons.append(save, cancel);

  form.append(name.wrapper, description.wrapper, price.wrapper, errorLine, buttons);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorLine.textContent = '';

    const details = checkDetails(name.input.value.trim(), description.input.value.trim(), price.input.value);
    if (details.error) {
      errorLine.textContent = details.error;
      return;
    }

    setBusy(save, true, 'Saving...');

    try {
      await admin.updateProduct(product.id, {
        name: details.name,
        description: details.description,
        price_cents: details.price_cents,
      });

      say(`"${details.name}" was updated.`);
      await loadProducts();
    } catch (error) {
      if (!handleGateError(error)) errorLine.textContent = error.message;
      setBusy(save, false);
    }
  });

  return form;
}

// The form for setting the exact stock of a product
function stockForm(product, close) {
  const form = el('form', 'auth-form compact');
  form.noValidate = true;

  const stock = field(`stock-${product.id}`, 'Stock', { value: String(product.stock), type: 'number' });
  stock.input.min = '0';

  const errorLine = el('p', 'form-error');
  errorLine.setAttribute('role', 'alert');

  const save = el('button', null, 'Save stock');
  save.type = 'submit';

  const cancel = el('button', 'secondary', 'Cancel');
  cancel.type = 'button';
  cancel.addEventListener('click', close);

  const buttons = el('div', 'cart-actions');
  buttons.append(save, cancel);

  form.append(stock.wrapper, errorLine, buttons);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorLine.textContent = '';

    const checked = checkStock(stock.input.value);
    if (checked.error) {
      errorLine.textContent = checked.error;
      return;
    }

    setBusy(save, true, 'Saving...');

    try {
      await admin.setStock(product.id, checked.stock);
      say(`The stock of "${product.name}" is now ${checked.stock}.`);
      await loadProducts();
    } catch (error) {
      if (!handleGateError(error)) errorLine.textContent = error.message;
      setBusy(save, false);
    }
  });

  return form;
}

// Hides a product from the shop, or brings it back. Nothing is deleted.
async function toggleActive(product, button) {
  setBusy(button, true, product.is_active ? 'Hiding...' : 'Showing...');

  try {
    await admin.updateProduct(product.id, { is_active: !product.is_active });
    say(`"${product.name}" is now ${product.is_active ? 'hidden from' : 'visible in'} the shop.`);
    await loadProducts();
  } catch (error) {
    if (!handleGateError(error)) say(error.message, true);
    setBusy(button, false);
  }
}

function productRow(product) {
  const article = el('article', 'admin-row');

  const info = el('div', 'cart-info');
  info.append(
    el('p', 'cart-name', product.name),
    el('p', 'cart-unit', product.description || 'No description')
  );

  const meta = el('div', 'admin-meta');
  meta.append(
    el('p', 'line-total', formatMoney(product.price_cents)),
    el('p', product.stock === 0 ? 'stock stock-out' : 'stock', `${product.stock} in stock`),
    el(
      'span',
      `status ${product.is_active ? 'status-active' : 'status-hidden'}`,
      product.is_active ? 'Active' : 'Hidden'
    )
  );

  const formHolder = el('div', 'row-form');

  // Opens a form under the row, or closes it when it is already open.
  function toggle(build) {
    if (formHolder.firstChild) {
      formHolder.replaceChildren();
      return;
    }
    formHolder.replaceChildren(build(() => formHolder.replaceChildren()));
  }

  const editButton = el('button', 'secondary small', 'Edit');
  editButton.type = 'button';
  editButton.setAttribute('aria-label', `Edit ${product.name}`);
  editButton.addEventListener('click', () => toggle((close) => editForm(product, close)));

  const stockButton = el('button', 'secondary small', 'Restock');
  stockButton.type = 'button';
  stockButton.setAttribute('aria-label', `Change the stock of ${product.name}`);
  stockButton.addEventListener('click', () => toggle((close) => stockForm(product, close)));

  const visibilityButton = el('button', 'secondary small', product.is_active ? 'Hide' : 'Show');
  visibilityButton.type = 'button';
  visibilityButton.setAttribute(
    'aria-label',
    `${product.is_active ? 'Hide' : 'Show'} ${product.name} ${product.is_active ? 'from' : 'in'} the shop`
  );
  visibilityButton.addEventListener('click', () => toggleActive(product, visibilityButton));

  const actions = el('div', 'cart-actions');
  actions.append(editButton, stockButton, visibilityButton);

  article.append(info, meta, actions, formHolder);
  return article;
}

async function loadProducts() {
  const panel = panels.products;

  try {
    const result = await admin.getProducts(productsPage, PRODUCTS_PAGE_SIZE);
    const { data, pagination } = result;

    // A page that no longer exists (for example after hiding the last item): go back a page.
    if (data.length === 0 && pagination.total > 0 && productsPage > 1) {
      productsPage = pagination.totalPages;
      await loadProducts();
      return;
    }

    const list = el('div', 'cart-list');
    list.append(...data.map(productRow));

    panel.replaceChildren(
      addProductForm(),
      data.length > 0 ? list : el('p', 'message', 'There are no products yet.'),
      buildPager(pagination, (page) => {
        productsPage = page;
        loadProducts();
      })
    );
  } catch (error) {
    if (!handleGateError(error)) {
      panel.replaceChildren(el('p', 'message message-error', error.message));
    }
  }
}

// ---------- Orders (everyone's, read-only) ----------

const ordersState = { status: '', page: 1 };

function ordersFilter() {
  const wrapper = el('div', 'filter-row');

  const label = el('label', null, 'Show');
  label.htmlFor = 'orders-filter';

  const select = el('select');
  select.id = 'orders-filter';

  const choices = [
    ['', 'All orders'],
    ['pending', 'Pending payment'],
    ['paid', 'Paid'],
    ['cancelled', 'Cancelled'],
    ['failed', 'Failed'],
  ];
  for (const [value, text] of choices) {
    const option = el('option', null, text);
    option.value = value;
    select.append(option);
  }
  select.value = ordersState.status;

  select.addEventListener('change', () => {
    ordersState.status = select.value;
    ordersState.page = 1;
    loadOrders().then(() => document.getElementById('orders-filter')?.focus());
  });

  wrapper.append(label, select);
  return wrapper;
}

function adminOrderRow(order) {
  const info = el('div');
  info.append(
    el('p', 'cart-name', `Order #${order.id}`),
    el('p', 'cart-unit', `${order.user_email} · ${formatDate(order.created_at)}`)
  );

  const row = el('article', 'admin-order-row');
  row.append(
    info,
    statusBadge(order.status),
    el('p', 'cart-unit', `${order.item_count} item${order.item_count === 1 ? '' : 's'}`),
    el('p', 'line-total', formatMoney(order.total_cents))
  );
  return row;
}

async function loadOrders() {
  const panel = panels.orders;

  try {
    const result = await admin.getOrders(ordersState.status, ordersState.page, ORDERS_PAGE_SIZE);
    const { data, pagination } = result;

    // A page that no longer exists: go to the last one.
    if (data.length === 0 && pagination.total > 0 && ordersState.page > 1) {
      ordersState.page = pagination.totalPages;
      await loadOrders();
      return;
    }

    const list = el('div', 'cart-list');
    list.append(...data.map(adminOrderRow));

    panel.replaceChildren(
      ordersFilter(),
      data.length > 0 ? list : el('p', 'message', 'No orders match.'),
      buildPager(pagination, (page) => {
        ordersState.page = page;
        loadOrders();
      })
    );
  } catch (error) {
    if (!handleGateError(error)) {
      panel.replaceChildren(el('p', 'message message-error', error.message));
    }
  }
}

// ---------- the three sections ----------

const loaders = { overview: loadOverview, products: loadProducts, orders: loadOrders };

// admin.html#products opens the Products section
function readSection() {
  const name = window.location.hash.slice(1);
  return SECTIONS.includes(name) ? name : 'overview';
}

function openSection(name) {
  for (const section of SECTIONS) {
    panels[section].hidden = section !== name;

    const button = document.getElementById(`tab-${section}`);
    if (section === name) {
      button.setAttribute('aria-current', 'page');
    } else {
      button.removeAttribute('aria-current');
    }
  }

  say('');
  window.history.replaceState(null, '', `#${name}`);
  loaders[name]();
}

function start() {
  gate.hidden = true;
  app.hidden = false;

  for (const name of SECTIONS) {
    document.getElementById(`tab-${name}`).addEventListener('click', () => openSection(name));
  }

  openSection(readSection());
}

showApiStatus();

if (!getToken()) {
  showGate('Please log in to use the admin page.', linkButton('Log in', loginUrl()));
} else if (getUser()?.role !== 'admin') {
  showGate('This page is for administrators only.', linkButton('Back to the shop', 'index.html'));
} else {
  start();
}