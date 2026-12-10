import { createAccount, safeNext } from './auth.js';
import { getUser } from './session.js';
import { showApiStatus } from './status.js';
import { setFlash } from './flash.js';
import { addPasswordToggles } from './password-toggle.js';
import { emailProblem, newPasswordProblem, confirmProblem } from './validate.js';
import {
  withSlowNotice,
  setBusy,
  setFieldError,
  clearFieldErrors,
  watchFields,
  focusFirstError,
  showSuccess,
} from './form.js';

const next = safeNext(new URLSearchParams(window.location.search).get('next'));

const form = document.getElementById('signup-form');
const emailField = document.getElementById('email');
const passwordField = document.getElementById('password');
const confirmField = document.getElementById('confirm');
const note = document.getElementById('form-note');
const errorBox = document.getElementById('form-error');
const submitButton = form.querySelector('button[type="submit"]');

// The eye buttons that show and hide the passwords
addPasswordToggles(form);

// Already logged in? Say so, instead of showing the form.
const current = getUser();
if (current) {
  showSuccess({
    form,
    title: 'You are already logged in',
    text: `You are logged in as ${current.email}.`,
    href: next,
  });
}

// Each message goes away when the visitor starts fixing that field.
watchFields(form);

// Puts an answer from the API next to the field it is about.
function showApiError(error) {
  if (error.status === 409) {
    setFieldError(emailField, 'An account with this email already exists. Try logging in instead.');
    emailField.focus();
    return;
  }

  if (error.status === 400 && /email/i.test(error.message)) {
    setFieldError(emailField, error.message);
    emailField.focus();
    return;
  }

  if (error.status === 400 && /password/i.test(error.message)) {
    setFieldError(passwordField, error.message);
    passwordField.focus();
    return;
  }

  // Anything else (too many signups, server asleep, no connection...)
  errorBox.textContent = error.message;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearFieldErrors(form);
  errorBox.textContent = '';

  const email = emailField.value.trim();
  const password = passwordField.value;
  const confirm = confirmField.value;

  // Checks in the browser first, so each field gets its own message.
  // The API checks everything again.
  setFieldError(emailField, emailProblem(email));
  setFieldError(passwordField, newPasswordProblem(password));
  setFieldError(confirmField, confirmProblem(password, confirm));

  if (form.querySelector('[aria-invalid="true"]')) {
    focusFirstError(form);
    return;
  }

  setBusy(submitButton, true, 'Creating your account...');

  try {
    await withSlowNotice(note, () => createAccount(email, password));
  } catch (error) {
    showApiError(error);
    setBusy(submitButton, false);
    return;
  }

  // The account exists. Leave a one-time message (and the email) for the login page.
  setFlash('You have successfully signed up. Please log in with your new account.', email);

  // Keep the "come back to where you were" page, if there is one
  const loginUrl = next === 'index.html' ? 'login.html' : `login.html?next=${encodeURIComponent(next)}`;

  showSuccess({
    form,
    title: 'You have successfully signed up',
    text: 'Taking you to the log in page...',
    href: loginUrl,
    linkText: 'Go to log in now',
  });

  // After 3 seconds, go to the login page by ourselves
  setTimeout(() => {
    window.location.href = loginUrl;
  }, 3000);
});

showApiStatus();