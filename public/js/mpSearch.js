// The search box on a vote page: type an MP's name or a party, and the
// hemicycle dims everyone else while a list shows the matches as text.

import { el, VOTE_TYPES } from './dom.js';
import { seatIcon } from './hemicycle.js';

// Remembered while the page is open, so you can follow "Mette" or "SF"
// from one vote to the next without retyping.
let lastQuery = '';

// Lower-case the Danish way, so "Østergaard" matches "østergaard".
function lower(text) {
  return text.toLocaleLowerCase('da');
}

// Turns what the user typed into a test function: (mp) => true / false.
// Returns null when the box is empty (meaning: no filter at all).
//
//   "sf"      → exactly a party's short name → that party's members only
//   "mette"   → anyone whose name contains it
//   "venstre" → also matches full party names (Venstre, Radikale Venstre)
export function makeMatcher(query, mps) {
  const wanted = lower(query.trim());
  if (!wanted) return null;

  const isPartyCode = mps.some((mp) => lower(mp.party) === wanted);
  if (isPartyCode) {
    return (mp) => lower(mp.party) === wanted;
  }
  return (mp) => lower(mp.name).includes(wanted) || lower(mp.partyName).includes(wanted);
}

// Builds the search field and the result list for one vote.
//   mps       – the vote's 179 MP rows
//   hemicycle – { highlight(matcher), focusSeat(mpId) } from hemicycle.js
// Returns two elements so voteDetail.js can place them where it wants.
export function renderSearch(mps, hemicycle) {
  const field = el('div', 'search');
  const label = el('label', 'search__label', 'Søg efter medlem eller parti');
  label.htmlFor = 'mp-search';
  const input = el('input', 'search__input');
  input.id = 'mp-search';
  input.type = 'search';
  input.placeholder = 'F.eks. Mette eller SF';
  input.autocomplete = 'off';
  input.value = lastQuery;
  const status = el('p', 'search__status');
  status.setAttribute('role', 'status'); // read aloud when the text changes
  field.append(label, input, status);

  const results = el('ul', 'results');
  results.hidden = true;

  const voteLabel = Object.fromEntries(VOTE_TYPES.map((type) => [type.key, type.label]));

  function update() {
    const matcher = makeMatcher(input.value, mps);
    hemicycle.highlight(matcher);

    if (!matcher) {
      status.textContent = '';
      results.hidden = true;
      return;
    }

    const matches = mps.filter(matcher).sort((a, b) => a.name.localeCompare(b.name, 'da'));
    status.textContent = matches.length === 0
      ? `Ingen medlemmer matcher „${input.value.trim()}“.`
      : `${matches.length} af ${mps.length} medlemmer matcher.`;

    // Each match is a button: pressing it jumps to that MP's seat.
    results.replaceChildren(...matches.map((mp) => {
      const button = el('button', 'results__button');
      button.type = 'button';
      button.append(
        seatIcon(mp.vote),
        el('strong', '', mp.name),
        el('span', 'results__party', mp.party),
        el('span', 'results__vote', voteLabel[mp.vote]),
      );
      button.addEventListener('click', () => hemicycle.focusSeat(mp.mpId));
      const item = el('li');
      item.append(button);
      return item;
    }));
    results.hidden = matches.length === 0;
  }

  // "input" fires on every keystroke. Checking 179 rows takes well under a
  // millisecond, so we can simply redo the search each time.
  input.addEventListener('input', () => {
    lastQuery = input.value;
    update();
  });

  update(); // apply a remembered query straight away
  return { field, results };
}
