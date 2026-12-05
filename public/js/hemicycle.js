// Draws the parliament as a half circle of seats in SVG.
//
// Three parts:
//   1. seatPositions()  – pure maths: where does each seat go?
//   2. renderHemicycle() – turns MPs + positions into SVG elements
//   3. keyboard and pointer handling

import { VOTE_TYPES } from './dom.js';
import { partyRank } from './parties.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

// All sizes are in "viewBox units", the SVG's own ruler. The browser scales
// the whole drawing to fit the page, so these never need to change.
const ROWS = 8;
const INNER_RADIUS = 110; // radius of the front row
const OUTER_RADIUS = 300; // radius of the back row
const SEAT_RADIUS = 10.5;
const HIT_RADIUS = 13.5;  // the invisible touch area around a seat
const LABEL_RADIUS = OUTER_RADIUS + 24; // where the party names sit
const MIN_SEATS_FOR_LABEL = 4;          // tiny parties get no label (they would overlap)

// SVG elements must be created with a namespace, otherwise the browser
// treats <circle> as an unknown HTML tag and draws nothing.
function svgEl(tag, attributes = {}) {
  const element = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
  return element;
}

// ---------- 1. Geometry ----------

// Returns one { row, col, angle, x, y } per seat.
//
// Picture 8 half-circle rows, like the rows of an amphitheatre. A longer row
// (bigger radius) gets more seats, in proportion to its length. Within a row
// the seats are spread evenly from the far left (angle π, i.e. 180°) to the
// far right (angle 0).
export function seatPositions(total) {
  const radii = [];
  for (let row = 0; row < ROWS; row++) {
    radii.push(INNER_RADIUS + (row * (OUTER_RADIUS - INNER_RADIUS)) / (ROWS - 1));
  }
  const radiusSum = radii.reduce((sum, radius) => sum + radius, 0);

  // Share the seats out by row length, then give any rounding leftovers
  // (plus or minus a seat or two) to the back row.
  const seatsPerRow = radii.map((radius) => Math.round((total * radius) / radiusSum));
  const handedOut = seatsPerRow.reduce((sum, count) => sum + count, 0);
  seatsPerRow[ROWS - 1] += total - handedOut;

  const seats = [];
  radii.forEach((radius, row) => {
    const count = seatsPerRow[row];
    for (let col = 0; col < count; col++) {
      const angle = count === 1 ? Math.PI / 2 : Math.PI - (col / (count - 1)) * Math.PI;
      seats.push({
        row,
        col,
        angle,
        x: radius * Math.cos(angle),
        y: -radius * Math.sin(angle), // minus: in SVG, y grows downwards
      });
    }
  });
  return seats;
}

// ---------- 2. Drawing ----------

// The white mark inside a seat, so the vote never depends on colour alone:
//   for = check mark, against = cross, neither = dash, absent = empty ring.
const SYMBOL_PATHS = {
  for: 'M-4.5 0.5 L-1.5 3.5 L4.5 -3',
  against: 'M-3.5 -3.5 L3.5 3.5 M3.5 -3.5 L-3.5 3.5',
  neither: 'M-4 0 L4 0',
};

// The circle + mark for one vote type, centred on (0, 0).
function seatShapes(voteKey) {
  const shapes = [svgEl('circle', { class: 'seat__shape', r: SEAT_RADIUS })];
  if (SYMBOL_PATHS[voteKey]) {
    shapes.push(svgEl('path', { class: 'seat__symbol', d: SYMBOL_PATHS[voteKey] }));
  }
  return shapes;
}

// A small stand-alone seat, used in the legend and the tooltip.
export function seatIcon(voteKey) {
  const svg = svgEl('svg', { class: `seat-icon seat--${voteKey}`, viewBox: '-13 -13 26 26', 'aria-hidden': 'true' });
  svg.append(...seatShapes(voteKey));
  return svg;
}

const voteLabel = Object.fromEntries(VOTE_TYPES.map((type) => [type.key, type.label]));
const voteOrder = Object.fromEntries(VOTE_TYPES.map((type, index) => [type.key, index]));

// Party first (left to right), then by vote so a split party shows as clear
// blocks, then by name. Remove the middle line if you prefer every MP to
// keep the same seat from vote to vote.
function bySeatOrder(a, b) {
  return partyRank(a.party) - partyRank(b.party)
    || a.party.localeCompare(b.party)
    || voteOrder[a.vote] - voteOrder[b.vote]
    || a.name.localeCompare(b.name, 'da');
}

// Builds the whole <svg> and returns { element, highlight, focusSeat }.
//   vote    – one vote from our backend (with vote.votes = the MPs)
//   tooltip – { show(seatElement, mp), hide() } from tooltip.js
export function renderHemicycle(vote, tooltip) {
  const mps = [...vote.votes].sort(bySeatOrder);

  // Seats sorted left → right (and front → back at the same angle). Handing
  // the sorted MPs to the sorted seats makes every party a "pizza slice".
  const positions = seatPositions(mps.length)
    .sort((a, b) => b.angle - a.angle || a.row - b.row);

  const margin = 44;
  const size = OUTER_RADIUS + margin;
  const svg = svgEl('svg', {
    class: 'hemicycle',
    viewBox: `${-size} ${-size} ${size * 2} ${size + SEAT_RADIUS + 6}`,
    role: 'group',
    'aria-label': `Folketingssalen med ${mps.length} pladser. Brug piletasterne til at gå fra plads til plads.`,
  });

  svg.append(centreText(vote), ...partyLabels(mps, positions));

  // One <g> (group) per seat, moved into place with transform.
  const seats = mps.map((mp, index) => {
    const position = positions[index];
    const group = svgEl('g', {
      class: `seat seat--${mp.vote}`,
      transform: `translate(${position.x.toFixed(1)} ${position.y.toFixed(1)})`,
      role: 'img',
      'aria-label': `${mp.name}, ${mp.party}: ${voteLabel[mp.vote]}`,
      tabindex: '-1',
    });
    // An invisible, slightly bigger circle under the seat. It fills the gap
    // to the neighbouring seats, so fingers and mice have a larger target.
    group.append(svgEl('circle', { class: 'seat__hit', r: HIT_RADIUS }), ...seatShapes(mp.vote));
    svg.append(group);
    return { element: group, mp, ...position };
  });

  if (seats.length > 0) {
    seats[0].element.setAttribute('tabindex', '0'); // the one seat Tab lands on
    addInteraction(svg, seats, tooltip);
  }

  // We hand back the drawing plus two "remote control buttons" for the search.
  return {
    element: svg,

    // Dims every seat whose MP fails the test. highlight(null) un-dims all.
    highlight(matcher) {
      for (const seat of seats) {
        seat.element.classList.toggle('is-dimmed', Boolean(matcher) && !matcher(seat.mp));
      }
    },

    // Moves focus to one MP's seat (which also shows the tooltip).
    focusSeat(mpId) {
      seats.find((seat) => seat.mp.mpId === mpId)?.element.focus();
    },
  };
}

// The result written in the empty middle of the half circle.
function centreText(vote) {
  const group = svgEl('g', { class: 'hemicycle__centre', 'aria-hidden': 'true' });
  const result = svgEl('text', { class: 'hemicycle__result', y: -42 });
  result.textContent = vote.passed ? '✓ Vedtaget' : '✗ Forkastet';
  const numbers = svgEl('text', { class: 'hemicycle__numbers', y: -16 });
  numbers.textContent = `${vote.counts.for} for · ${vote.counts.against} imod`;
  group.append(result, numbers);
  return group;
}

// Party short names just outside the back row, at the middle of each party's slice.
function partyLabels(mps, positions) {
  const angles = {}; // party → the angles of all its seats
  mps.forEach((mp, index) => {
    (angles[mp.party] ||= []).push(positions[index].angle);
  });

  const labels = [];
  for (const [party, list] of Object.entries(angles)) {
    if (list.length < MIN_SEATS_FOR_LABEL) continue;
    const middle = list.reduce((sum, angle) => sum + angle, 0) / list.length;
    const label = svgEl('text', {
      class: 'hemicycle__party',
      x: (LABEL_RADIUS * Math.cos(middle)).toFixed(1),
      y: (-LABEL_RADIUS * Math.sin(middle)).toFixed(1),
      'aria-hidden': 'true',
    });
    label.textContent = party;
    labels.push(label);
  }
  return labels;
}

// ---------- 3. Mouse, touch and keyboard ----------

function addInteraction(svg, seats, tooltip) {
  // Look up our seat data from the element an event happened on.
  const seatFor = (target) => {
    const element = target.closest?.('.seat');
    return element ? seats.find((seat) => seat.element === element) : null;
  };

  let active = null;
  function activate(seat) {
    active?.element.classList.remove('is-active');
    active = seat;
    if (seat) {
      seat.element.classList.add('is-active');
      tooltip.show(seat.element, seat.mp);
    } else {
      tooltip.hide();
    }
  }

  // "Event delegation": one listener on the <svg> instead of 179 on the
  // seats. Events bubble up from the seat, and we check where they started.

  // Mouse: show while hovering.
  svg.addEventListener('mouseover', (event) => {
    const seat = seatFor(event.target);
    if (seat) activate(seat);
  });
  svg.addEventListener('mouseleave', () => {
    // If a seat still has keyboard focus, go back to showing that one.
    activate(seatFor(document.activeElement));
  });

  // Touch and click: tapping a seat focuses it, which shows the tooltip.
  svg.addEventListener('click', (event) => {
    seatFor(event.target)?.element.focus();
  });

  // Keyboard focus. "Roving tabindex": only the focused seat has
  // tabindex="0", so the Tab key enters the hemicycle once and leaves again,
  // instead of stopping on all 179 seats. Arrow keys move inside.
  svg.addEventListener('focusin', (event) => {
    const seat = seatFor(event.target);
    if (!seat) return;
    for (const other of seats) other.element.setAttribute('tabindex', '-1');
    seat.element.setAttribute('tabindex', '0');
    activate(seat);
  });
  svg.addEventListener('focusout', () => activate(null));

  svg.addEventListener('keydown', (event) => {
    const seat = seatFor(event.target);
    if (!seat) return;

    if (event.key === 'Escape') {
      activate(null);
      return;
    }
    const next = neighbour(seats, seat, event.key);
    if (next) {
      event.preventDefault(); // stop the arrow key from scrolling the page
      next.element.focus();
    }
  });
}

// Which seat does an arrow key lead to?
//   Left / Right – the next seat in the same row
//   Up / Down    – the seat at the closest angle one row back / forward
function neighbour(seats, from, key) {
  if (key === 'ArrowLeft' || key === 'ArrowRight') {
    const col = from.col + (key === 'ArrowRight' ? 1 : -1);
    return seats.find((seat) => seat.row === from.row && seat.col === col);
  }
  if (key === 'ArrowUp' || key === 'ArrowDown') {
    const row = from.row + (key === 'ArrowUp' ? 1 : -1);
    const candidates = seats.filter((seat) => seat.row === row);
    candidates.sort((a, b) => Math.abs(a.angle - from.angle) - Math.abs(b.angle - from.angle));
    return candidates[0];
  }
  return null;
}
