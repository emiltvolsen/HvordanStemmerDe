// One statement: how each party came down on it, and every bill the
// figure is built from.
//
// The bills are the point of this page. A share like "3 af 4" is only
// worth as much as the four bills behind it, so they are listed in full,
// with the direction we gave each one and whether anyone actually voted
// against it. A reader who disagrees with the selection can see exactly
// what they are disagreeing with.

import { el, formatDate, renderMessage } from './dom.js';
import { fetchStatement } from './api.js';
import { partyRank } from './parties.js';

const content = document.querySelector('#statement-content');
const message = document.querySelector('#statement-message');
const status = document.querySelector('#statement-status');
const heading = document.querySelector('#statement-heading');

let current = null;

export async function showStatement(id) {
  if (current?.id !== id) {
    current = null;
    content.replaceChildren();
  }
  message.hidden = true;
  status.textContent = 'Henter udsagnet …';

  try {
    current = await fetchStatement(id);
  } catch (error) {
    status.textContent = '';
    renderMessage(message, 'Udsagnet kunne ikke hentes', error.message, () => showStatement(id));
    return;
  }

  status.textContent = '';
  heading.textContent = current.title;
  document.title = `${current.title} – Hvordan stemmer de?`;
  draw();
}

function percent(share) {
  return share === null ? '–' : `${Math.round(share * 100)} %`;
}

function draw() {
  content.replaceChildren();
  content.append(el('h2', 'statement-page__claim', current.title));

  const contested = current.contested === 0
    ? `Ingen af de ${current.bills.length} forslag var omstridte: der var under 10 % imod hver gang.`
    : `${current.contested} af ${current.bills.length} forslag var omstridt${current.contested === 1 ? '' : 'e'}`
      + ', altså med mindst 10 % imod.';
  content.append(el('p', 'statement-page__counts', contested));

  content.append(partyTable());
  content.append(el('h3', 'statement-page__heading', 'Forslagene bag tallet'));
  content.append(billList());
}

// Parties down the side, their record across the statement's bills.
// Parties that never took a side are kept in, with a dash, rather than
// dropped — the North Atlantic seats are usually absent, and hiding them
// would make the table look more complete than it is.
function partyTable() {
  const table = el('table', 'party-table');
  const head = el('tr');
  for (const label of ['Parti', 'Enig i', 'Andel']) {
    const th = el('th', '', label);
    th.scope = 'col';
    head.append(th);
  }
  const thead = el('thead');
  thead.append(head);
  table.append(thead);

  const body = el('tbody');
  for (const party of current.parties) {
    const row = el('tr');
    const name = el('th', '', party.partyName);
    name.scope = 'row';
    row.append(name);
    row.append(el('td', '', party.took === 0 ? 'tog ikke stilling' : `${party.agreed} af ${party.took}`));
    row.append(el('td', 'party-table__share', percent(party.share)));
    body.append(row);
  }
  table.append(body);
  return table;
}

function billList() {
  const list = el('ol', 'statement-bills');

  for (const bill of current.bills) {
    const item = el('li', 'statement-bill');

    const top = el('p', 'statement-bill__head');
    top.append(el('span', 'statement-bill__number', bill.number));
    if (bill.direction === -1) {
      // Without this the reader would have no way of knowing that a yes
      // to this bill counted as a no to the statement.
      top.append(el('span', 'statement-bill__flip', 'et ja tæller som uenig'));
    }
    top.append(el('span', 'statement-bill__heat', bill.contested ? 'omstridt' : 'næsten enigt'));
    item.append(top);

    const title = el('h4', 'statement-bill__title');
    const link = el('a', '', bill.lead || bill.shortTitle || bill.number);
    link.href = `#vote/${bill.voteId}`;
    title.append(link);
    item.append(title);

    item.append(el('p', 'statement-bill__meta', `${formatDate(bill.date)} · ${bill.passed ? 'vedtaget' : 'forkastet'}`));
    item.append(el('p', 'statement-bill__parties', splitLine(bill)));

    list.append(item);
  }

  return list;
}

// Which parties came down on each side of this one bill, in the
// hemicycle's left-to-right order so the line reads like the chamber.
function splitLine(bill) {
  const against = bill.parties
    .filter((party) => party.position === 'against')
    .sort((a, b) => partyRank(a.party) - partyRank(b.party))
    .map((party) => party.party);

  if (against.length === 0) return 'Ingen partier stemte imod.';
  return `Imod: ${against.join(', ')}`;
}
