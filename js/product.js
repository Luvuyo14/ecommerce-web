import { api } from './api.js';
import { formatMoney } from './format.js';
import { el, showMessage } from './ui.js';
import { showApiStatus } from './status.js';
import { isLoggedIn } from './session.js';
import { addToCart } from './cart.js';
import { loginUrl } from './page.js';
import { setBusy } from './form.js';

const container = document.getElementById('product');

// product.html?id=3  gives 3. Anything else gives null.
function readId() {
  const id = Number(new URLSearchParams(window.location.search).get('id'));
  return Number.isInteger(id) && id > 0 ? id : null;
}

// The quantity box, the "Add to cart" button and the message line under them.
function buyForm(product) {
  const max = Math.min(product.stock, 99); // the API never allows more than the stock, or 99

  const label = el('label', null, 'Quantity');
  label.htmlFor = 'quantity';

  const quantityField = el('input');
  quantityField.id = 'quantity';
  quantityField.type = 'number';
  quantityField.min = '1';
  quantityField.max = String(max);
  quantityField.value = '1';
  quantityField.inputMode = 'numeric';

  const button = el('button', null, 'Add to cart');
  button.type = 'button';

  const note = el('p', 'card-note');
  note.setAttribute('role', 'status');

  const cartLink = el('a', 'back-link', 'View your cart');
  cartLink.href = 'cart.html';
  cartLink.hidden = true;

  function say(text, isError) {
    note.textContent = text;
    note.className = isError ? 'card-note card-note-error' : 'card-note';
  }

  button.addEventListener('click', async () => {
    const quantity = Number(quantityField.value);

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > max) {
      say(`Choose a quantity from 1 to ${max}.`, true);
      quantityField.focus();
      return;
    }

    // Not logged in: go to the login page, which brings the visitor back here afterwards.
    if (!isLoggedIn()) {
      window.location.href = loginUrl();
      return;
    }

    say('', false);
    cartLink.hidden = true;
    setBusy(button, true, 'Adding...');

    try {
      await addToCart(product.id, quantity);
      say(quantity === 1 ? 'Added to your cart.' : `Added ${quantity} to your cart.`, false);
      cartLink.hidden = false;
    } catch (error) {
      if (error.status === 401) {
        window.location.href = loginUrl(); // the token expired
        return;
      }
      say(error.message, true);
    } finally {
      setBusy(button, false);
    }
  });

  const row = el('div', 'buy-row');
  row.append(label, quantityField, button);

  const wrapper = el('div');
  wrapper.append(row, note, cartLink);
  return wrapper;
}

function renderProduct(product) {
  document.title = `${product.name} | E-Commerce Shop`;

  const inStock = product.stock > 0;

  const article = el('article', 'detail');
  article.append(
    el('h2', null, product.name),
    el('p', 'detail-description', product.description || 'No description yet.'),
    el('p', 'price price-large', formatMoney(product.price_cents)),
    el('p', inStock ? 'stock' : 'stock stock-out', inStock ? `${product.stock} in stock` : 'Out of stock')
  );

  if (inStock) {
    article.append(buyForm(product));
  }

  container.replaceChildren(article);
}

async function load() {
  const id = readId();

  if (id === null) {
    showMessage('That product link is not valid.');
    return;
  }

  const slowTimer = setTimeout(
    () => showMessage('Waking up the server... the free plan can take up to a minute.'),
    3000
  );

  try {
    const result = await api(`/products/${id}`);
    clearTimeout(slowTimer);
    showMessage('');
    renderProduct(result.data);
  } catch (error) {
    clearTimeout(slowTimer);
    showMessage(
      error.status === 404 ? 'This product does not exist or is no longer for sale.' : error.message
    );
  }
}

showApiStatus();
load();