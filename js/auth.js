import { api } from './api.js';
import { saveSession } from './session.js';

// Logs in and remembers the token. Throws an ApiError with a readable message on failure.
export async function login(email, password) {
  const result = await api('/auth/login', {
    method: 'POST',
    body: { email, password },
  });

  saveSession(result.token, result.user);
  return result.user;
}

// Creates an account. (The caller then logs in.)
export async function createAccount(email, password) {
  return api('/auth/signup', {
    method: 'POST',
    body: { email, password },
  });
}

// After logging in we may send the visitor back to where they were (?next=...).
// We ONLY accept the names of our own pages, never a full web address,
// so nobody can build a link that sends people to a bad website after they log in.
export function safeNext(value) {
  const ownPage = /^[A-Za-z0-9_-]+\.html(\?[A-Za-z0-9_=&%.+-]*)?$/;
  return typeof value === 'string' && ownPage.test(value) ? value : 'index.html';
}