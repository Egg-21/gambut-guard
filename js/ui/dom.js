/** Small DOM helpers. Content is always added with textContent or cloned <template>s, never innerHTML. */

export const byId = (id) => document.getElementById(id);
export const queryAll = (selector, root = document) => [...root.querySelectorAll(selector)];

/** Creates an element: createElement('span', { className: 'history-number', text: '12', attributes: { 'aria-hidden': 'true' } }). */
export function createElement(tagName, { className, text, attributes } = {}) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  for (const [name, value] of Object.entries(attributes || {})) element.setAttribute(name, value);
  return element;
}

/** Returns a copy of the content of <template id="…">. */
export const cloneTemplate = (id) => byId(id).content.cloneNode(true);

/** Sets aria-pressed on every button of a group: the one that matches is pressed. */
export function setPressed(buttons, isPressed) {
  for (const button of buttons) button.setAttribute('aria-pressed', String(isPressed(button)));
}

/** Runtime values (sizes, positions, slider fill) are passed to CSS as custom properties. */
export const setCssVariable = (element, name, value) => element.style.setProperty(name, value);
