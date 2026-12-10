// Makes an element and sets its text safely.
// textContent shows text exactly as it is, so anything from the API
// (a product name, a search word) can never run as code.
export function el(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

// Shows a short message in the <p id="message"> that every page has.
export function showMessage(text) {
  const box = document.getElementById('message');
  if (box) box.textContent = text;
}