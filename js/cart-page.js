import { el } from './ui.js';
import { formatMoney } from './format.js';
import { getToken } from './session.js';
import { getCart, setQuantity, removeFromCart, clearCart } from './cart.js';
import { loginUrl } from './page.js';
import { showApiStatus } from './status.js';

const container = document.getElementById('cart');
const messageBox = document.getElementById('message');

const MAX_QUANTITY = 99; // the same limit as the API

let busy = false; // true while a change is being saved

function say(text, isError = false) {
  messageBox.textContent = text;
  messageBox.classList.toggle('message-error', isError);
}

// ---------- drawing ----------

function renderLoggedOut() {
  const link = el('a', 'button', 'Log in');
  link.href = loginUrl();

  const box = el('div', 'empty');
  box.append(el('p', null, 'Please log in to see your cart.'), link);
  container.replaceChildren(box);
}

function renderEmpty() {
  const link = el('a', 'button', 'Browse the shop');
  link.href = 'index.html';

  const box = el('div', 'empty');
  box.append(el('p', null, 'Your cart is empty.'), link);
  container.replaceChildren(box);
}

// One small button, like "+" or "-"
function qtyButton(symbol, label, disabled, onClick) {
  const button = el('button', 'secondary', symbol);
  button.type = 'button';
  button.setAttribute('aria-label', label);
  button.disabled = disabled;
  button.addEventListener('click', onClick);
  return button;
}

function row(item) {
  const article = el('article', 'cart-row');

  // The name links to the product page
  const name = el('a', 'cart-name', item.name);
  name.href = `product.html?id=${encodeURIComponent(item.product_id)}`;

  const info = el('div', 'cart-info');
  info.append(name, el('p', 'cart-unit', `${formatMoney(item.price_cents)} each`));

  if (!item.available) {
    info.append(
      el(
        'p',
        'cart-warning',
        'This item is not available in this quantity right now. Lower the quantity or remove it.'
      )
    );
  }

  const quantity = el('div', 'qty');
  quantity.append(
    qtyButton('−', `Decrease the quantity of ${item.name}`, item.quantity <= 1, () =>
      change(() => setQuantity(item.product_id, item.quantity - 1))
    ),
    el('span', 'qty-value', String(item.quantity)),
    qtyButton('+', `Increase the quantity of ${item.name}`, item.quantity >= MAX_QUANTITY, () =>
      change(() => setQuantity(item.product_id, item.quantity + 1))
    )
  );

  // The line total comes from the API, so the browser never does the money maths.
  const lineTotal = el('p', 'line-total', formatMoney(item.line_total_cents));

  const removeButton = el('button', 'secondary small remove', 'Remove');
  removeButton.type = 'button';
  removeButton.setAttribute('aria-label', `Remove ${item.name} from the cart`);
  removeButton.addEventListener('click', () => change(() => removeFromCart(item.product_id)));

  article.append(info, quantity, lineTotal, removeButton);
  return article;
}

function summary(cart) {
  const box = el('section', 'cart-summary');

  box.append(
    el('p', null, `${cart.item_count} item${cart.item_count === 1 ? '' : 's'} in your cart`),
    el('p', 'cart-total', `Total: ${formatMoney(cart.total_cents)}`)
  );

  if (cart.has_unavailable_items) {
    box.append(
      el(
        'p',
        'cart-warning',
        'Some items are not available in the quantity you chose. Fix them before checking out.'
      )
    );
  }

  // Checkout and payment are built in the next step (F4).
  const checkoutButton = el('button', null, 'Checkout');
  checkoutButton.type = 'button';
  checkoutButton.disabled = true;
  checkoutButton.title = 'Checkout and payment come in the next step';

  const clearButton = el('button', 'secondary', 'Clear cart');
  clearButton.type = 'button';

  const actions = el('div', 'cart-actions');
  actions.append(checkoutButton, clearButton);

  // The "Are you sure?" box. It lives in the page, so the browser cannot block it.
  const confirmBox = el('div', 'confirm-box');
  confirmBox.hidden = true;
  confirmBox.setAttribute('role', 'alert');

  const yesButton = el('button', 'danger', 'Yes, clear my cart');
  yesButton.type = 'button';
  yesButton.addEventListener('click', () => change(() => clearCart()));

  const cancelButton = el('button', 'secondary', 'Cancel');
  cancelButton.type = 'button';

  const confirmButtons = el('div', 'cart-actions');
  confirmButtons.append(yesButton, cancelButton);
  confirmBox.append(el('p', null, 'Remove everything from your cart?'), confirmButtons);

  clearButton.addEventListener('click', () => {
    actions.hidden = true;
    confirmBox.hidden = false;
    yesButton.focus();
  });

  cancelButton.addEventListener('click', () => {
    confirmBox.hidden = true;
    actions.hidden = false;
    clearButton.focus();
  });

  box.append(actions, confirmBox, el('p', 'hint', 'Checkout and payment come in the next step.'));
  return box;
}

function render(cart) {
  if (cart.items.length === 0) {
    renderEmpty();
    return;
  }

  const list = el('div', 'cart-list');
  list.append(...cart.items.map(row));
  container.replaceChildren(list, summary(cart));
}

// ---------- doing things ----------

// Runs one change (a quantity, a removal, clearing...), then draws the new cart the API gives back.
// While it runs, the cart is dimmed and further clicks are ignored.
async function change(action) {
  if (busy) return;
  busy = true;
  container.classList.add('is-busy');
  say('');

  try {
    render(await action());
  } catch (error) {
    if (error.status === 401) {
      renderLoggedOut(); // the token expired
      say('Your session has ended. Please log in again.', true);
      return;
    }

    say(error.message, true); // for example: "Only 8 in stock."

    // The item may have been removed in another tab or on another device: show the real cart.
    if (error.status === 404) await load();
  } finally {
    busy = false;
    container.classList.remove('is-busy');
  }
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
    const cart = await getCart();
    clearTimeout(slowTimer);
    say('');
    render(cart);
  } catch (error) {
    clearTimeout(slowTimer);

    if (error.status === 401) {
      renderLoggedOut();
      say('Your session has ended. Please log in again.', true);
      return;
    }
    say(error.message, true);
  }
}

showApiStatus();
load();