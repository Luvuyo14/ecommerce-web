// Small helpers shared by the login and signup forms.

// Runs a task. If it takes longer than 3 seconds, shows a "waking up" note
// (the free server sleeps when nobody visits).
export async function withSlowNotice(noteBox, task) {
  const timer = setTimeout(() => {
    noteBox.textContent = 'Waking up the server... the free plan can take up to a minute.';
  }, 3000);

  try {
    return await task();
  } finally {
    clearTimeout(timer);
    noteBox.textContent = '';
  }
}

// Disables a button and changes its label while we wait, then puts it back.
export function setBusy(button, busy, busyText) {
  if (busy) {
    button.dataset.label = button.textContent;
    button.textContent = busyText;
    button.disabled = true;
  } else {
    button.textContent = button.dataset.label ?? button.textContent;
    button.disabled = false;
  }
}

// Shows (or clears) the message under ONE field, and marks that field as wrong.
// The message goes into the element with the id "<field id>-error".
export function setFieldError(input, message) {
  const box = document.getElementById(`${input.id}-error`);
  if (box) box.textContent = message;

  if (message) {
    input.setAttribute('aria-invalid', 'true');
    input.classList.add('input-error');
  } else {
    input.removeAttribute('aria-invalid');
    input.classList.remove('input-error');
  }
}

export function clearFieldErrors(form) {
  for (const input of form.querySelectorAll('input')) {
    setFieldError(input, '');
  }
}

// Clears a field's message as soon as the visitor starts fixing it.
export function watchFields(form) {
  for (const input of form.querySelectorAll('input')) {
    input.addEventListener('input', () => setFieldError(input, ''));
  }
}

// Moves the cursor to the first field that has a problem.
export function focusFirstError(form) {
  form.querySelector('[aria-invalid="true"]')?.focus();
}

// Replaces the form with a success message and a button.
// "href" must already be a safe address (one of our own pages).
export function showSuccess({ form, title, text, href, linkText = 'Continue' }) {
  const heading = document.getElementById('success-title');
  heading.textContent = title;
  document.getElementById('success-text').textContent = text;

  const link = document.getElementById('success-link');
  link.href = href;
  link.textContent = linkText;

  form.hidden = true;
  for (const id of ['page-title', 'switch-page', 'flash']) {
    const element = document.getElementById(id);
    if (element) element.hidden = true;
  }

  document.getElementById('success').hidden = false;
  heading.focus(); // so screen readers announce the message
}