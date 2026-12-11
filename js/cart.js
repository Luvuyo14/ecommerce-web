import { api, ApiError } from './api.js';
import { getToken, clearSession } from './session.js';

// ---------- the little number next to "Cart" in the header ----------
// sessionStorage keeps it for this tab only, so the header can show it at once
// while the real number is being fetched.

const COUNT_KEY = 'shop.cartCount';

export function getCachedCount() {
  try {
    const count = Number.parseInt(window.sessionStorage.getItem(COUNT_KEY), 10);
    return Number.isInteger(count) && count >= 0 ? count : 0;
  } catch {
    return 0;
  }
}

// Saves the number and announces it. The header listens for "cart-changed".
export function setCachedCount(count) {
  try {
    window.sessionStorage.setItem(COUNT_KEY, String(count));
  } catch {
    // nothing we can do
  }
  window.dispatchEvent(new CustomEvent('cart-changed', { detail: { count } }));
}

export function forgetCartCount() {
  try {
    window.sessionStorage.removeItem(COUNT_KEY);
  } catch {
    // nothing we can do
  }
}

// ---------- talking to the cart doors of the API ----------

// Every cart door needs the token (the "wristband").
export async function cartCall(path, options = {}) {
  const token = getToken();
  if (!token) throw new ApiError('Please log in first.', 401);

  try {
    return await api(path, { ...options, token });
  } catch (error) {
    // The server did not accept the token (expired or invalid): forget it.
    if (error.status === 401) {
      clearSession();
      forgetCartCount();
    }
    throw error;
  }
}

// Remembers the new item count, and gives back the cart: { items, item_count, total_cents, ... }
function remember(result) {
  setCachedCount(result.data.item_count);
  return result.data;
}

export async function getCart() {
  return remember(await cartCall('/cart'));
}

export async function addToCart(productId, quantity = 1) {
  return remember(
    await cartCall('/cart/items', { method: 'POST', body: { product_id: productId, quantity } })
  );
}

export async function setQuantity(productId, quantity) {
  return remember(
    await cartCall(`/cart/items/${encodeURIComponent(productId)}`, {
      method: 'PATCH',
      body: { quantity },
    })
  );
}

export async function removeFromCart(productId) {
  return remember(
    await cartCall(`/cart/items/${encodeURIComponent(productId)}`, { method: 'DELETE' })
  );
}

export async function clearCart() {
  return remember(await cartCall('/cart', { method: 'DELETE' }));
}

// Fetches the real number for the header. If it fails, the header keeps its old number.
export async function refreshCartCount() {
  if (!getToken()) return;

  try {
    await getCart();
  } catch {
    // not important enough to bother the visitor
  }
}
