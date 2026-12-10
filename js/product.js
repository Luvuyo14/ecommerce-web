import { api } from './api.js';
import { formatMoney } from './format.js';
import { el, showMessage } from './ui.js';
import { showApiStatus } from './status.js';

const container = document.getElementById('product');

// product.html?id=3  gives 3. Anything else gives null.
function readId() {
  const id = Number(new URLSearchParams(window.location.search).get('id'));
  return Number.isInteger(id) && id > 0 ? id : null;
}

function renderProduct(product) {
  document.title = `${product.name} | E-Commerce Shop`;

  const inStock = product.stock > 0;

  const addButton = el('button', null, 'Add to cart');
  addButton.type = 'button';
  addButton.disabled = true;
  addButton.title = 'The cart arrives in a later step';

  const article = el('article', 'detail');
  article.append(
    el('h2', null, product.name),
    el('p', 'detail-description', product.description || 'No description yet.'),
    el('p', 'price price-large', formatMoney(product.price_cents)),
    el('p', inStock ? 'stock' : 'stock stock-out', inStock ? `${product.stock} in stock` : 'Out of stock'),
    addButton,
    el('p', 'hint', 'Login and the shopping cart are coming in the next steps.')
  );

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