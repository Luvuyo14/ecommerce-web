import { cartCall as authedApi, setCachedCount } from './cart.js';

// All the order and payment doors of the API, in one place.
// They all send the saved token (authedApi does that).

// Turns the cart into an order. The API empties the cart, so the header counter goes to 0.
export async function createOrder() {
  const result = await authedApi('/checkout', { method: 'POST' });
  setCachedCount(0);
  return result.data;
}

// A page of the visitor's orders: { data: [...], pagination: {...} }
export function getOrders(page = 1, limit = 10) {
  return authedApi(`/orders?page=${page}&limit=${limit}`);
}

export async function getOrder(id) {
  const result = await authedApi(`/orders/${encodeURIComponent(id)}`);
  return result.data;
}

export async function cancelOrder(id) {
  const result = await authedApi(`/orders/${encodeURIComponent(id)}/cancel`, { method: 'POST' });
  return result.data;
}

// Starts a payment. Gives back { order_id, reference, amount_cents, authorization_url }.
export async function startPayment(orderId) {
  const result = await authedApi(`/orders/${encodeURIComponent(orderId)}/pay`, { method: 'POST' });
  return result.data;
}

// Asks the API to check with Paystack what really happened. Gives back { message, data }.
export function verifyPayment(reference) {
  return authedApi(`/payments/verify/${encodeURIComponent(reference)}`);
}