// The page the visitor is on, written like "product.html?id=3".
export function currentPage() {
  const file = window.location.pathname.split('/').pop() || 'index.html';
  return `${file}${window.location.search}`;
}

// The address of the login page that brings the visitor back to this page afterwards.
export function loginUrl() {
  return `login.html?next=${encodeURIComponent(currentPage())}`;
}
