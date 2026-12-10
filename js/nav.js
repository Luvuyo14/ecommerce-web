import { el } from './ui.js';
import { getUser, clearSession } from './session.js';

// Draws the account area of the header:
// "Log in / Sign up" when logged out, or the email and a red "Log out" button when logged in.
export function renderNav() {
  const nav = document.getElementById('site-nav');
  if (!nav) return;

  const user = getUser();

  if (user) {
    // The email is set with textContent, so it can never run as code.
    const who = el('span', 'nav-user', user.email);

    const logoutButton = el('button', 'logout small', 'Log out');
    logoutButton.type = 'button';
    logoutButton.addEventListener('click', () => {
      clearSession();
      window.location.href = 'index.html';
    });

    nav.replaceChildren(who, logoutButton);
  } else {
    // Links that bring the visitor back to this page afterwards.
    const here = `${window.location.pathname.split('/').pop() || 'index.html'}${window.location.search}`;

    const loginLink = el('a', 'nav-link', 'Log in');
    loginLink.href = `login.html?next=${encodeURIComponent(here)}`;

    const signupLink = el('a', 'nav-link nav-link-primary', 'Sign up');
    signupLink.href = `signup.html?next=${encodeURIComponent(here)}`;

    nav.replaceChildren(loginLink, signupLink);
  }
}

renderNav();