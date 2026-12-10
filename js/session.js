import('./js/nav.js').catch(e => console.log(e.message))

// Remembers who is logged in, using the browser's localStorage.
// localStorage survives reloads and closing the tab. Any script on the page can read it,
// which is why we never put untrusted text into the page as HTML.

const TOKEN_KEY = 'shop.token';
const USER_KEY = 'shop.user';

// Storage can be blocked (for example in some private modes),
// so every use is wrapped in try/catch.
function read(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // nothing we can do
  }
}

function remove(key) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // nothing we can do
  }
}

// A token is three parts joined by dots. The middle part is readable by anyone,
// so we can see when it expires. (We could NOT change it: the stamp would break.)
function readPayload(token) {
  try {
    const middle = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(window.atob(middle));
  } catch {
    return null;
  }
}

// For convenience only. The server always checks the token for real.
function isExpired(token) {
  const payload = readPayload(token);
  if (!payload || typeof payload.exp !== 'number') return true;
  return payload.exp * 1000 <= Date.now() + 10_000; // 10 seconds of margin
}

export function saveSession(token, user) {
  write(TOKEN_KEY, token);
  write(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  remove(TOKEN_KEY);
  remove(USER_KEY);
}

// The token, or null when nobody is logged in (or the token has expired).
export function getToken() {
  const token = read(TOKEN_KEY);
  if (!token) return null;

  if (isExpired(token)) {
    clearSession();
    return null;
  }
  return token;
}

// { id, email, role }, or null when nobody is logged in.
export function getUser() {
  if (!getToken()) return null;

  try {
    return JSON.parse(read(USER_KEY));
  } catch {
    return null;
  }
}

export function isLoggedIn() {
  return getToken() !== null;
}