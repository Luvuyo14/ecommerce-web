import { el } from './ui.js';
import { getToken } from './session.js';
import { verifyPayment } from './orders.js';
import { loginUrl } from './page.js';
import { showApiStatus } from './status.js';

const result = document.getElementById('result');

// The same rule as the API: letters, digits, dash, dot and equals.
const REFERENCE_PATTERN = /^[A-Za-z0-9.=-]{1,100}$/;

// Paystack sends the visitor back to ...payment-return.html?trxref=ABC&reference=ABC
function readReference() {
  const params = new URLSearchParams(window.location.search);
  const value = params.get('reference') ?? params.get('trxref') ?? '';
  return REFERENCE_PATTERN.test(value) ? value : null;
}

function linkButton(label, href, secondary = false) {
  const link = el('a', secondary ? 'button secondary' : 'button', label);
  link.href = href;
  return link;
}

// Draws one panel. kind is "success", "notice" (blue edge) or "alert-box" (red).
function show(kind, title, text, buttons = []) {
  const heading = el('h2', null, title);
  heading.tabIndex = -1;

  const panel = el('section', kind);
  panel.append(heading, el('p', null, text));

  if (buttons.length > 0) {
    const row = el('div', 'cart-actions');
    row.append(...buttons);
    panel.append(row);
  }

  result.replaceChildren(panel);
  heading.focus(); // so screen readers announce it
}

async function check() {
  const reference = readReference();

  if (!reference) {
    show('alert-box', 'No payment found', 'This link does not contain a payment reference.', [
      linkButton('My orders', 'orders.html'),
    ]);
    return;
  }

  if (!getToken()) {
    show('notice', 'Please log in', 'Log in to see the result of your payment.', [
      linkButton('Log in', loginUrl()),
    ]);
    return;
  }

  show(
    'notice',
    'Checking your payment...',
    'Please wait a moment. The first check can take longer if the server is waking up.'
  );

  try {
    // We do NOT believe the address we arrived by. We ask the API,
    // and the API asks Paystack what really happened.
    const answer = await verifyPayment(reference);
    const { order_id: orderId, order_status: orderStatus, payment_status: paymentStatus } = answer.data;

    const orderLink = linkButton('View your order', `order.html?id=${encodeURIComponent(orderId)}`);

    if (paymentStatus === 'success' && orderStatus === 'paid') {
      show('success', 'Payment successful', 'Thank you! Your order has been paid.', [
        orderLink,
        linkButton('Keep shopping', 'index.html', true),
      ]);
    } else if (paymentStatus === 'needs_refund') {
      show('alert-box', 'We received your payment, but there is a problem', answer.message, [orderLink]);
    } else if (paymentStatus === 'failed') {
      show(
        'alert-box',
        'The payment did not go through',
        'You can try again from your order.',
        [orderLink]
      );
    } else {
      const again = el('button', null, 'Check again');
      again.type = 'button';
      again.addEventListener('click', check);

      show(
        'notice',
        'We have not received your payment yet',
        'If you have just paid, wait a few seconds and check again. If you left the payment page without paying, you can pay again from your order.',
        [again, orderLink]
      );
    }
  } catch (error) {
    if (error.status === 401) {
      show('notice', 'Please log in', 'Your session has ended. Log in to see your payment.', [
        linkButton('Log in', loginUrl()),
      ]);
      return;
    }

    if (error.status === 404) {
      show('alert-box', 'Payment not found', 'We could not find that payment on your account.', [
        linkButton('My orders', 'orders.html'),
      ]);
      return;
    }

    const again = el('button', null, 'Check again');
    again.type = 'button';
    again.addEventListener('click', check);
    show('alert-box', 'We could not check your payment', error.message, [again]);
  }
}

showApiStatus();
check();