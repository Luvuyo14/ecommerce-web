// Checks for the forms.
// Each function returns a message for the visitor, or "" when the value is fine.

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function emailProblem(value) {
  if (!value) return 'Enter your email address.';
  if (value.length > 254) return 'That email address is too long.';
  if (!EMAIL_PATTERN.test(value)) return 'Enter a valid email address, like name@example.com.';
  return '';
}

// Login: we only check that something was typed.
// We never tell a visitor what the password rules are.
export function loginPasswordProblem(value) {
  return value ? '' : 'Enter your password.';
}

// Signup: the rules match the ones the API enforces.
export function newPasswordProblem(value) {
  if (!value) return 'Choose a password.';
  if (value.length < 8) return 'The password must be at least 8 characters long.';
  if (value.length > 72) return 'The password must be 72 characters or fewer.';
  return '';
}

export function confirmProblem(password, confirm) {
  if (!confirm) return 'Repeat your password.';
  if (password !== confirm) return 'The two passwords do not match.';
  return '';
}