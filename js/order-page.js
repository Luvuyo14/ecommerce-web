import { el } from './ui.js';
import { formatMoney } from './format.js';
import { getToken } from './session.js';
import { getOrder, cancelOrder, startPayment } from './orders.js';
import { statusBadge, formatDate } from './order-ui.js';
import { loginUrl } from './page.js';
import { showApiStatus } from './status.js';

const container = document.getElementById('order');
const messageBox = document.getElementById('message');

let busy = false; // true while something is being saved
let leaving = false; // true once we are on our way to the payment page

function say(text, isError = false) {
  messageBox.textContent = text;
  messageBox.classList.toggle('message-error', isError);
}

// order.html?id=5  gives 5. Anything else gives null.
function readId() {
  const id = Number(new URLSearchParams(window.location.search).get('id'));
  return Number.isInteger(id) && id > 0 ? id : null;
}

function renderLoggedOut() {
  const link = el('a', 'button', 'Log in');
  link.href = loginUrl();

  const box = el('div', 'empty');
  box.append(el('p', null, 'Please log in to see your order.'), link);
  container.replaceChildren(box);
}

// We only follow a payment address that really belongs to Paystack, over HTTPS.
// If the API ever gave us anything else, we would refuse to go there.
function paystackAddress(value) {
  try {
    const url = new URL(value);
    const isPaystack = url.hostname === 'paystack.com' || url.hostname.endsWith('.paystack.com');
    return url.protocol === 'https:' && isPaystack ? url.href : null;
  } catch {
    return null;
  }
}

// ---------- drawing ----------

function itemRow(item) {
  const name = el('a', 'cart-name', item.product_name);
  name.href = `product.html?id=${encodeURIComponent(item.product_id)}`;

  // The name and price are the ones frozen at checkout, not today's.
  const info = el('div');
  info.append(
    name,
    el('p', 'cart-unit', `${item.quantity} × ${formatMoney(item.unit_price_cents)}`)
  );

  const row = el('div', 'order-item');
  row.append(info, el('p', 'line-total', formatMoney(item.line_total_cents)));
  return row;
}

const NOTES = {
  pending:
    'Your items are reserved for you. Pay now to finish the order, or cancel it to release them.',
  paid: 'Thank you! Your payment was received.',
  cancelled: 'This order was cancelled.',
  failed: 'The payment for this order failed.',
};

// The Pay and Cancel buttons (only for orders that are still waiting for payment)
function actions(order) {
  if (order.status !== 'pending') return null;

  const payButton = el('button', null, 'Pay now');
  payButton.type = 'button';
  payButton.addEventListener('click', () => payNow(order));

  const cancelButton = el('button', 'secondary', 'Cancel order');
  cancelButton.type = 'button';

  const buttons = el('div', 'cart-actions');
  buttons.append(payButton, cancelButton);

  // The "Are you sure?" box lives in the page, so the browser cannot block it.
  const confirmBox = el('div', 'confirm-box');
  confirmBox.hidden = true;
  confirmBox.setAttribute('role', 'alert');

  const yesButton = el('button', 'danger', 'Yes, cancel the order');
  yesButton.type = 'button';
  yesButton.addEventListener('click', () =>
    change(() => cancelOrder(order.id), 'Your order has been cancelled and the items went back on the shelf.')
  );

  const keepButton = el('button', 'secondary', 'Keep the order');
  keepButton.type = 'button';

  const confirmButtons = el('div', 'cart-actions');
  confirmButtons.append(yesButton, keepButton);
  confirmBox.append(el('p', null, 'Cancel this order?'), confirmButtons);

  cancelButton.addEventListener('click', () => {
    buttons.hidden = true;
    confirmBox.hidden = false;
    yesButton.focus();
  });

  keepButton.addEventListener('click', () => {
    confirmBox.hidden = true;
    buttons.hidden = false;
    cancelButton.focus();
  });

  const wrapper = el('div');
  wrapper.append(buttons, confirmBox);
  return wrapper;
}

function render(order) {
  document.title = `Order #${order.id} | E-Commerce Shop`;

  const head = el('div', 'order-head');
  head.append(el('h2', null, `Order #${order.id}`), statusBadge(order.status));

  const list = el('div', 'cart-list');
  list.append(...order.items.map(itemRow));

  const summary = el('section', 'cart-summary');
  summary.append(
    el('p', 'cart-total', `Total: ${formatMoney(order.total_cents)}`),
    el('p', null, NOTES[order.status] ?? '')
  );

  const buttons = actions(order);
  if (buttons) summary.append(buttons);

  container.replaceChildren(
    head,
    el('p', 'hint', `Placed on ${formatDate(order.created_at)}`),
    list,
    summary
  );
}

// ---------- doing things ----------

// Runs one change (cancelling), then draws the new order the API gives back.
async function change(action, successText) {
  if (busy) return;
  busy = true;
  container.classList.add('is-busy');
  say('');

  try {
    render(await action());
    say(successText);
  } catch (error) {
    if (error.status === 401) {
      renderLoggedOut();
      say('Your session has ended. Please log in again.', true);
      return;
    }
    await load(); // show the order as it really is now
    say(error.message, true);
  } finally {
    busy = false;
    container.classList.remove('is-busy');
  }
}

// Starts a payment and sends the visitor to Paystack's payment page.
async function payNow(order) {
  if (busy) return;
  busy = true;
  container.classList.add('is-busy');
  say('');

  try {
    const payment = await startPayment(order.id);
    const address = paystackAddress(payment.authorization_url);

    if (!address) {
      say('The payment address was not what we expected, so we did not follow it.', true);
      return;
    }

    leaving = true; // stay "busy" while the browser moves on
    say('Taking you to the secure Paystack payment page...');
    window.location.href = address;
  } catch (error) {
    if (error.status === 401) {
      renderLoggedOut();
      say('Your session has ended. Please log in again.', true);
      return;
    }
    if (error.status === 409) await load(); // for example: the order was paid or cancelled elsewhere
    say(error.message, true);
  } finally {
    if (!leaving) {
      busy = false;
      container.classList.remove('is-busy');
    }
  }
}

async function load() {
  const id = readId();

  if (id === null) {
    say('That order link is not valid.', true);
    return;
  }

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
    const order = await getOrder(id);
    clearTimeout(slowTimer);
    say('');
    render(order);
  } catch (error) {
    clearTimeout(slowTimer);

    if (error.status === 401) {
      renderLoggedOut();
      say('Your session has ended. Please log in again.', true);
      return;
    }

    container.replaceChildren();
    say(error.status === 404 ? 'We could not find that order.' : error.message, true);
  }
}

showApiStatus();
load();