// Small helpers shared by the other frontend files.

// Creates an element in one line:  el('p', 'note', 'Hello')
//
// The text is set with textContent, never innerHTML. textContent treats
// everything as plain text, so even if a bill title contained "<script>",
// the browser would just show those characters instead of running them.
export function el(tag, className = '', text = '') {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== '') element.textContent = text;
  return element;
}

// Fills `container` with a heading, an explanation and (optionally) a
// "try again" button. Used for error states and empty states.
export function renderMessage(container, heading, text, onRetry) {
  container.replaceChildren(el('h3', '', heading), el('p', '', text));
  if (onRetry) {
    const button = el('button', 'button', 'Prøv igen');
    button.type = 'button';
    button.addEventListener('click', onRetry);
    container.append(button);
  }
  container.hidden = false;
}

// The four ways an MP can vote, in the order we always show them.
// "key" matches the backend's JSON; "label" is what people read.
export const VOTE_TYPES = [
  { key: 'for', label: 'For' },
  { key: 'against', label: 'Imod' },
  { key: 'neither', label: 'Hverken for eller imod', shortLabel: 'Hverken' },
  { key: 'absent', label: 'Fravær' },
];

const dateFormat = new Intl.DateTimeFormat('da-DK', { day: 'numeric', month: 'long', year: 'numeric' });

// "2026-11-12" → "12. november 2026"
export function formatDate(isoDate) {
  if (!isoDate) return 'Ukendt dato';
  return dateFormat.format(new Date(`${isoDate}T00:00:00`));
}
