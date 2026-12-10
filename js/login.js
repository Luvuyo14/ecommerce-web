import { login, safeNext } from './auth.js';
import { getUser } from './session.js';
import { showApiStatus } from './status.js';
import { renderNav } from './nav.js';
import { takeFlash } from './flash.js';
import { addPasswordToggles } from './password-toggle.js';
import { emailProblem, loginPasswordProblem } from './validate.js';
import {
  withSlowNotice,
  setBusy,
  setFieldError,
  clearFieldErrors,
  focusFirstError,
  showSuccess,
} from './form.js';

const next = safeNext(new URLSearchParams(window.location.search).get('next'));

const form = document.getElementById('login-form');
const emailField = document.getElementById('email');
const passwordField = document.getElementById('password');
const flashBox = document.getElementById('flash');
const note = document.getElementById('form-note');
const errorBox = document.getElementById('form-error');
const submitButton = form.querySelector('button[type="submit"]');

// The eye button that shows and hides the password
addPasswordToggles(form);

// Take the one-time message left by the signup page (it is forgotten after this).
const flash = takeFlash();

// Already logged in? Say so, instead of showing the form again.
const current = getUser();
if (current) {
  showSuccess({
    form,
    title: 'You are already logged in',
    text: `You are logged in as ${current.email}.`,
    href: next,
  });
} else if (flash) {
  // Just signed up: show the message, fill in the email and go to the password.
  flashBox.textContent = flash.message;
  flashBox.hidden = false;
  if (flash.email) emailField.value = flash.email;
  (flash.email ? passwordField : emailField).focus();
}

// As soon as the visitor starts typing, the red messages go away.
form.addEventListener('input', () => {
  clearFieldErrors(form);
  errorBox.textContent = '';
});

// Puts an answer from the API next to the field it is about.
function showApiError(error) {
  if (error.status === 401) {
    // We do NOT say which of the two is wrong: that would reveal which emails have accounts.
    setFieldError(emailField, 'Check your email address.');
    setFieldError(passwordField, 'The email or password you entered is incorrect.');
    passwordField.value = '';
    passwordField.focus();
    return;
  }

  if (error.status === 400) {
    setFieldError(emailField, emailProblem(emailField.value.trim()) || 'Check your email address.');
    setFieldError(passwordField, loginPasswordProblem(passwordField.value) || 'Check your password.');
    focusFirstError(form);
    return;
  }

  // Anything else (too many attempts, server asleep, no connection...)
  errorBox.textContent = error.message;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault(); // do not reload the page
  clearFieldErrors(form);
  errorBox.textContent = '';
  flashBox.hidden = true;

  const email = emailField.value.trim();
  const password = passwordField.value;

  // Checks in the browser first, so each field gets its own message.
  const emailMessage = emailProblem(email);
  const passwordMessage = loginPasswordProblem(password);
  setFieldError(emailField, emailMessage);
  setFieldError(passwordField, passwordMessage);

  if (emailMessage || passwordMessage) {
    focusFirstError(form);
    return;
  }

  setBusy(submitButton, true, 'Logging in...');

  try {
    const user = await withSlowNotice(note, () => login(email, password));
    renderNav(); // the header now shows the email and the red Log out button
    showSuccess({
      form,
      title: 'You have successfully logged in',
      text: `Welcome back, ${user.email}.`,
      href: next,
    });
  } catch (error) {
    showApiError(error);
    setBusy(submitButton, false);
  }
});

showApiStatus();