import { cartCall as authedApi } from './cart.js';

// All the admin doors of the API. Every call sends the saved token,
// and the API only answers if that token belongs to an admin.
// (Hiding buttons in the page is for convenience. This is the real lock.)

export const getStats = () => authedApi('/admin/stats');

export const getLowStock = (threshold = 5, limit = 10) =>
  authedApi(`/admin/inventory/low-stock?threshold=${threshold}&limit=${limit}`);

export const getPayments = (status, limit = 10) =>
  authedApi(`/admin/payments?status=${encodeURIComponent(status)}&limit=${limit}`);

export const getProducts = (page, limit) =>
  authedApi(`/admin/products?page=${page}&limit=${limit}`);

export const createProduct = (body) => authedApi('/admin/products', { method: 'POST', body });

export const updateProduct = (id, body) =>
  authedApi(`/admin/products/${encodeURIComponent(id)}`, { method: 'PATCH', body });

export const setStock = (id, stock) =>
  authedApi(`/admin/products/${encodeURIComponent(id)}/stock`, { method: 'PATCH', body: { stock } });

export function getOrders(status, page, limit) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (status) params.set('status', status);
  return authedApi(`/admin/orders?${params}`);
}