// The party breakdown under the hemicycle: one row per party with a small
// stacked bar and the four numbers.
//
// It is a real <table>, because that is what this is: rows (parties) and
// columns (vote types). Screen readers can then read "S, For, 30" for any
// cell, and the coloured bar is just an extra for the eyes.

import { el, VOTE_TYPES } from './dom.js';
import { seatIcon } from './hemicycle.js';
import { partyRank } from './parties.js';

// Groups the 179 MP rows by party:
//   [{ party: 'S', partyName: 'Socialdemokratiet', total: 38,
//      counts: { for: 30, against: 0, neither: 0, absent: 8 } }, ...]
export function countByParty(votes) {
  const byParty = new Map();
  for (const mp of votes) {
    if (!byParty.has(mp.party)) {
      byParty.set(mp.party, {
        party: mp.party,
        partyName: mp.partyName,
        total: 0,
        counts: { for: 0, against: 0, neither: 0, absent: 0 },
      });
    }
    const row = byParty.get(mp.party);
    row.total += 1;
    row.counts[mp.vote] += 1;
  }
  // Same left-to-right order as the hemicycle.
  return [...byParty.values()].sort((a, b) =>
    partyRank(a.party) - partyRank(b.party) || a.party.localeCompare(b.party));
}

export function renderPartyTable(votes) {
  const parties = countByParty(votes);
  const biggest = Math.max(...parties.map((row) => row.total));

  const table = el('table', 'party-table');
  table.append(el('caption', 'visually-hidden', 'Stemmer fordelt på partier'));

  // Header row: Parti | Fordeling | For | Imod | Hverken | Fravær
  const headRow = el('tr');
  headRow.append(headerCell('Parti'), headerCell('Fordeling', 'party-table__bar-cell'));
  for (const type of VOTE_TYPES) {
    const cell = headerCell('', 'party-table__number');
    const label = el('span', 'party-table__label', type.shortLabel || type.label);
    cell.append(seatIcon(type.key), label);
    cell.title = type.label;
    headRow.append(cell);
  }
  const head = el('thead');
  head.append(headRow);

  const body = el('tbody');
  for (const row of parties) {
    const tr = el('tr');

    // First cell: "S" plus the full name (the name is hidden on narrow screens).
    const name = el('th', 'party-table__party');
    name.scope = 'row';
    name.append(el('strong', '', row.party), el('span', 'party-table__name', row.partyName));

    const barCell = el('td', 'party-table__bar-cell');
    barCell.append(partyBar(row, biggest));

    tr.append(name, barCell);
    for (const type of VOTE_TYPES) {
      const count = row.counts[type.key];
      const cell = el('td', 'party-table__number', String(count));
      if (count === 0) cell.classList.add('is-zero'); // zeros are dimmed so the eye skips them
      tr.append(cell);
    }
    body.append(tr);
  }

  table.append(head, body);
  return table;
}

function headerCell(text, className = '') {
  const cell = el('th', className, text);
  cell.scope = 'col';
  return cell;
}

// One stacked bar. Its length shows the party's size compared with the
// biggest party; its segments show how the party's MPs voted.
function partyBar(row, biggest) {
  const bar = el('div', 'counts-bar party-bar');
  bar.setAttribute('aria-hidden', 'true'); // the numbers next to it say the same
  bar.style.width = `${(row.total / biggest) * 100}%`;
  for (const type of VOTE_TYPES) {
    if (row.counts[type.key] === 0) continue;
    const segment = el('span', `counts-bar__segment vote-bg--${type.key}`);
    segment.style.flexGrow = row.counts[type.key];
    bar.append(segment);
  }
  return bar;
}
