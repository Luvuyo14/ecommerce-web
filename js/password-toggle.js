// Adds a "show password" eye button to every password field inside the given element.

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgElement(name, attributes) {
  const node = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes)) {
    node.setAttribute(key, value);
  }
  return node;
}

// The open eye (password hidden: click to show it)
// and the crossed-out eye (password visible: click to hide it).
function eyeIcon(crossedOut) {
  const svg = svgElement('svg', {
    viewBox: '0 0 24 24',
    width: '20',
    height: '20',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
    focusable: 'false',
  });

  if (crossedOut) {
    svg.append(
      svgElement('path', {
        d: 'M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24',
      }),
      svgElement('line', { x1: '1', y1: '1', x2: '23', y2: '23' })
    );
  } else {
    svg.append(
      svgElement('path', { d: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z' }),
      svgElement('circle', { cx: '12', cy: '12', r: '3' })
    );
  }

  return svg;
}

export function addPasswordToggles(root = document) {
  for (const input of root.querySelectorAll('input[type="password"]')) {
    const wrap = document.createElement('div');
    wrap.className = 'password-wrap';

    const button = document.createElement('button');
    button.type = 'button'; // never submits the form
    button.className = 'password-toggle';

    const setVisible = (visible) => {
      input.type = visible ? 'text' : 'password';
      button.setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
      button.setAttribute('aria-pressed', String(visible));
      button.replaceChildren(eyeIcon(visible));
    };

    button.addEventListener('click', () => {
      setVisible(input.type === 'password');
      input.focus();
    });

    // Hide the password again when the form is sent
    input.form?.addEventListener('submit', () => setVisible(false));

    // Put the input and the button side by side in a wrapper
    input.replaceWith(wrap);
    wrap.append(input, button);
    setVisible(false);
  }
}