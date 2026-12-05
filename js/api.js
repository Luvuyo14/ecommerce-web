import { API_URL } from './config.js';

// An error that carries the HTTP status (404, 409...) and the answer's data.
export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

// One function for every call to the API.
// api('/products')
// api('/cart/items', { method: 'POST', body: { product_id: 1 }, token })
export async function api(path, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    // fetch only fails like this when it could not talk to the server at all
    throw new ApiError(
      'Could not reach the API. The free server may be waking up (it can take up to a minute), ' +
        'or this website may not be on the API\'s CORS list. Check the browser console.',
      0
    );
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // the answer was not JSON
  }

  if (!response.ok) {
    throw new ApiError(data?.message ?? `The request failed (${response.status}).`, response.status, data);
  }

  return data;
}