// A one-time message that travels from one page to the next (signup, then login).
// sessionStorage belongs to this browser tab and is cleared when the tab closes.
// We use it instead of the address bar, because text in an address can be faked
// by anyone who sends you a link.

const KEY = 'shop.flash';

export function setFlash(message, email) {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify({ message, email }));
  } catch {
    // nothing we can do
  }
}

// Returns { message, email } once, then forgets it. Returns null when there is none.
export function takeFlash() {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    window.sessionStorage.removeItem(KEY);
    if (!raw) return null;

    const data = JSON.parse(raw);
    if (typeof data?.message !== 'string') return null;

    return {
      message: data.message,
      email: typeof data.email === 'string' ? data.email : '',
    };
  } catch {
    return null;
  }
}