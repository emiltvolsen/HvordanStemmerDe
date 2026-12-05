// The little card that appears next to a seat: photo, name, party, vote.
// There is only one tooltip element; we refill and move it for each seat.

import { el, VOTE_TYPES } from './dom.js';
import { seatIcon } from './hemicycle.js';

const GAP = 10; // space between the seat and the tooltip, in pixels

// ft.dk does not allow its MP photos to be shown on other websites: the
// browser refuses to display them. So we show initials instead and do not
// even ask for the photo. The address is still in the data (mp.photo); set
// this to true to try again if ft.dk ever changes its rules.
const SHOW_PHOTOS = false;

// "Mette Østergaard" → "MØ", shown when there is no photo.
function initials(name) {
  const words = name.trim().split(/\s+/);
  const first = words[0]?.[0] || '';
  const last = words.length > 1 ? words[words.length - 1][0] : '';
  return (first + last).toUpperCase();
}

function portrait(mp) {
  const placeholder = el('div', 'tooltip__photo tooltip__photo--initials', initials(mp.name));
  if (!SHOW_PHOTOS || !mp.photo) return placeholder;

  const image = el('img', 'tooltip__photo');
  image.alt = ''; // decorative: the name is right next to it
  image.referrerPolicy = 'no-referrer';
  // If the photo fails to load, swap in the initials instead of a broken image.
  image.addEventListener('error', () => image.replaceWith(placeholder));
  image.src = mp.photo;
  return image;
}

// wrapper – the element the tooltip lives in. It must have position: relative,
//           because the tooltip is placed with coordinates measured from it.
export function createTooltip(wrapper) {
  const tooltip = el('div', 'tooltip');
  tooltip.hidden = true;
  // Screen readers already get the same words from each seat's aria-label.
  tooltip.setAttribute('aria-hidden', 'true');
  wrapper.append(tooltip);

  function show(seatElement, mp) {
    const type = VOTE_TYPES.find((item) => item.key === mp.vote);

    const vote = el('span', 'tooltip__vote');
    vote.append(seatIcon(mp.vote), type.label);

    const text = el('div', 'tooltip__text');
    text.append(
      el('strong', 'tooltip__name', mp.name),
      el('span', 'tooltip__party', `${mp.partyName} (${mp.party})`),
      vote,
    );

    tooltip.replaceChildren(portrait(mp), text);
    tooltip.hidden = false;

    // Positioning. getBoundingClientRect() gives each box's place on screen;
    // subtracting the wrapper's corner turns that into wrapper coordinates.
    const wrap = wrapper.getBoundingClientRect();
    const seat = seatElement.getBoundingClientRect();
    const tip = tooltip.getBoundingClientRect();

    // Centre it above the seat, but never let it stick out of the wrapper.
    let left = seat.left + seat.width / 2 - wrap.left - tip.width / 2;
    left = Math.max(0, Math.min(left, wrap.width - tip.width));

    // Above the seat if there is room on screen, otherwise below it.
    const fitsAbove = seat.top - tip.height - GAP >= 0;
    const top = fitsAbove
      ? seat.top - wrap.top - tip.height - GAP
      : seat.bottom - wrap.top + GAP;

    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
  }

  function hide() {
    tooltip.hidden = true;
  }

  return { show, hide };
}
