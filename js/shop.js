import { api } from './api.js';
import { formatMoney } from './format.js';

const statusBadge = document.getElementById('api-status');
const messageBox = document.getElementById('message');
const productList = document.getElementById('products');

function setStatus(text, kind) {
  statusBadge.textContent = text;
  statusBadge.className = `badge badge-${kind}`;
}

function showMessage(text) {
  messageBox.textContent = text;
}

// Builds one product card.
// Everything that comes from the API is set with textContent, never innerHTML,
// so a product called "<script>..." is shown as text and can never run.
function productCard(product) {
  const card = document.createElement('article');
  card.className = 'card';

  const name = document.createElement('h2');
  name.textContent = product.name;

  const description = document.createElement('p');
  description.className = 'description';
  description.textContent = product.description;

  const price = document.createElement('p');
  price.className = 'price';
  price.textContent = formatMoney(product.price_cents);

  const stock = document.createElement('p');
  stock.className = product.stock > 0 ? 'stock' : 'stock stock-out';
  stock.textContent = product.stock > 0 ? `${product.stock} in stock` : 'Out of stock';

  card.append(name, description, price, stock);
  return card;
}

async function checkHealth() {
  try {
    await api('/health');
    setStatus('API: online', 'ok');
  } catch {
    setStatus('API: offline', 'bad');
  }
}

async function loadProducts() {
  // The free server sleeps when nobody visits, so the first call can be slow.
  const slowTimer = setTimeout(
    () => showMessage('Waking up the server... the free plan can take up to a minute.'),
    3000
  );

  try {
    const result = await api('/products');
    clearTimeout(slowTimer);
    productList.replaceChildren(...result.data.map(productCard));
    showMessage(result.data.length === 0 ? 'There are no products yet.' : '');
  } catch (error) {
    clearTimeout(slowTimer);
    showMessage(error.message);
  }
}

checkHealth();
loadProducts();