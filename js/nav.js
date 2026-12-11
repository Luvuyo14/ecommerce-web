import { el } from './ui.js';
import { getUser, clearSession } from './session.js';
import { getCachedCount, forgetCartCount, refreshCartCount } from './cart.js';
import { currentPage } from './page.js';

// ---------- things every page gets ----------

// A "Skip to main content" link. It is the first thing a keyboard user reaches,
// so they do not have to tab through the whole header on every page.
function addSkipLink() {
  const main = document.querySelector('main');
  if (!main || document.getElementById('skip-link')) return;

  main.id ||= 'main';
  main.tabIndex = -1; // so the link can move the cursor into it

  const link = document.createElement('a');
  link.id = 'skip-link';
  link.className = 'skip-link';
  link.href = '#main';
  link.textContent = 'Skip to main content';
  document.body.prepend(link);
}

// A small icon for the browser tab. It also stops browsers asking for favicon.ico,
// which would show a red 404 in the Console.
function addIcon() {
  if (document.querySelector('link[rel~="icon"]')) return;

  const icon = document.createElement('link');
  icon.rel = 'icon';
  icon.type = 'image/svg+xml';
  icon.href = 'favicon.svg';
  document.head.append(icon);
}

addSkipLink();
addIcon();

// ---------- the account area of the header ----------

// Whenever the cart changes anywhere, update the little number in the header.
window.addEventListener('cart-changed', (event) => {
  const counter = document.getElementById('cart-count');
  if (counter) counter.textContent = String(event.detail.count);
});

// Draws the account area of the header:
// "Log in / Sign up" when logged out, or Orders, Cart, the email and a red "Log out" button when logged in.
// Admins also get an Admin link. (Only a convenience: the API checks the role on every admin call.)
export function renderNav() {
  const nav = document.getElementById('site-nav');
  if (!nav) return;

  const user = getUser();

  if (user) {
    const links = [];

    if (user.role === 'admin') {
      const adminLink = el('a', 'nav-link', 'Admin');
      adminLink.href = 'admin.html';
      links.push(adminLink);
    }

    const ordersLink = el('a', 'nav-link', 'Orders');
    ordersLink.href = 'orders.html';

    const cartLink = el('a', 'nav-link cart-link', 'Cart');
    cartLink.href = 'cart.html';
    const counter = el('span', 'cart-count', String(getCachedCount()));
    counter.id = 'cart-count';
    cartLink.append(counter);

    // The email is set with textContent, so it can never run as code.
    const who = el('span', 'nav-user', user.email);

    const logoutButton = el('button', 'logout small', 'Log out');
    logoutButton.type = 'button';
    logoutButton.addEventListener('click', () => {
      clearSession();
      forgetCartCount();
      window.location.href = 'index.html';
    });

    nav.replaceChildren(...links, ordersLink, cartLink, who, logoutButton);

    // Fetch the real number. If the token turns out to be bad, draw the header again.
    refreshCartCount().then(() => {
      if (!getUser()) renderNav();
    });
  } else {
    // Links that bring the visitor back to this page afterwards.
    const here = encodeURIComponent(currentPage());

    const loginLink = el('a', 'nav-link', 'Log in');
    loginLink.href = `login.html?next=${here}`;

    const signupLink = el('a', 'nav-link nav-link-primary', 'Sign up');
    signupLink.href = `signup.html?next=${here}`;

    nav.replaceChildren(loginLink, signupLink);
  }
}

renderNav();