// The single-vote view: bill details, search, hemicycle, legend and party table.

import { fetchVote } from './api.js';
import { el, formatDate, renderMessage, VOTE_TYPES } from './dom.js';
import { renderHemicycle, seatIcon } from './hemicycle.js';
import { renderSearch } from './mpSearch.js';
import { renderPartyTable } from './partyBar.js';
import { createTooltip } from './tooltip.js';
import { resultBadge } from './voteList.js';

const contentEl = document.querySelector('#detail-content');
const messageEl = document.querySelector('#detail-message');
const statusEl = document.querySelector('#detail-status');

// The id we are currently showing. If you click vote A and then quickly
// vote B, A's answer may arrive last; this lets us ignore the latecomer.
let currentId = null;

export async function showVote(id) {
  currentId = id;
  messageEl.hidden = true;
  contentEl.replaceChildren(skeleton());
  statusEl.textContent = 'Indlæser afstemning…';

  try {
    const vote = await fetchVote(id);
    if (currentId !== id) return;

    contentEl.replaceChildren(...buildDetail(vote));
    document.title = `${vote.bill.number || 'Afstemning'} – Folketingets afstemninger`;
    statusEl.textContent = 'Afstemning indlæst.';
    // Move keyboard/screen-reader focus to the new heading, so they start
    // reading at the top of the new view rather than where the list was.
    contentEl.querySelector('h2').focus();
  } catch (error) {
    if (currentId !== id) return;

    contentEl.replaceChildren();
    renderMessage(messageEl, 'Afstemningen kunne ikke hentes', error.message, () => showVote(id));
    statusEl.textContent = 'Afstemningen kunne ikke hentes.';
  }
}

function skeleton() {
  const box = el('div', 'skeleton');
  box.setAttribute('aria-hidden', 'true');
  box.append(
    el('div', 'skeleton__line skeleton__line--short'),
    el('div', 'skeleton__line skeleton__line--medium'),
    el('div', 'skeleton__dome'),
  );
  return box;
}

// Returns the elements that make up the view, top to bottom.
function buildDetail(vote) {
  const facts = el('p', 'detail__facts');
  const date = el('time', '', formatDate(vote.date));
  if (vote.date) date.dateTime = vote.date;
  facts.append(billNumber(vote.bill), el('span', '', vote.reading), date, resultBadge(vote.passed));

  // Titelkort (the short title) is the heading; the full title follows below.
  const heading = el('h2', 'detail__title', vote.bill.shortTitle || vote.bill.title || 'Uden titel');
  heading.tabIndex = -1; // focusable from code (see showVote), but not a Tab stop

  const meta = el('p', 'detail__meta',
    [`Afstemning nr. ${vote.number}`, vote.type, vote.bill.session && `Samling ${vote.bill.session}`]
      .filter(Boolean).join(' · '));

  const top = [facts, heading, meta, ...proposedBy(vote.bill), ...billTexts(vote.bill)];

  if (vote.votes.length === 0) {
    const empty = el('div', 'message');
    renderMessage(empty, 'Ingen stemmer registreret', 'Der er ikke registreret individuelle stemmer for denne afstemning.');
    return [...top, empty];
  }

  // The wrapper is the tooltip's "home": the tooltip is positioned inside it.
  const wrapper = el('div', 'hemicycle-wrap');
  const tooltip = createTooltip(wrapper);
  const hemicycle = renderHemicycle(vote, tooltip);
  wrapper.prepend(hemicycle.element);

  const search = renderSearch(vote.votes, hemicycle);

  const hint = el('p', 'detail__hint',
    'Hold musen over en plads, tryk på den, eller brug piletasterne for at se, hvem der sidder der.');

  const partyHeading = el('h3', 'detail__subheading', 'Fordeling på partier');

  return [
    ...top,
    search.field,
    wrapper,
    legend(vote.counts),
    hint,
    search.results,
    partyHeading,
    renderPartyTable(vote.votes),
  ];
}

// Who put the bill forward, as a line under the title.
//
// A government bill reads "Fremsat af klima-, energi- og forsyningsminister
// Samira Nawa". A private one lists the MPs behind it; when there are many,
// they are folded into a <details> so the line stays short.
const MANY_PROPOSERS = 3;

function proposedBy(bill) {
  const info = bill.proposedBy;
  if (!info || info.people.length === 0) return [];

  // "Samira Nawa" or "Mette Thiesen (DF)" when we know the party.
  const names = info.people.map((person) =>
    (person.party ? `${person.name} (${person.party})` : person.name));

  if (info.kind === 'government') {
    const who = info.title ? `${info.title} ${names[0]}` : names[0];
    return [labelled('Fremsat af', who)];
  }

  if (names.length <= MANY_PROPOSERS) {
    return [labelled('Fremsat af', names.join(', '))];
  }

  const details = el('details', 'detail__text');
  details.append(
    el('summary', '', `Fremsat af ${names.length} medlemmer`),
    el('p', '', names.join(', ')),
  );
  return [details];
}

// "Fremsat af: <text>" as one paragraph.
function labelled(label, text) {
  const block = el('p', 'detail__text');
  block.append(el('strong', '', `${label}: `), text);
  return block;
}

// "L 36 B" as a link to the bill's page on ft.dk (or plain text if we have no link).
function billNumber(bill) {
  const number = bill.number || 'Uden nummer';
  if (!bill.url) return el('strong', '', number);

  const link = el('a', 'detail__bill-link', number);
  link.href = bill.url;
  link.target = '_blank';        // open in a new tab...
  link.rel = 'noopener';         // ...that gets no handle back to our page
  link.title = `Se ${number} på ft.dk (åbner i nyt vindue)`;
  link.append(el('span', 'visually-hidden', ' på ft.dk (åbner i nyt vindue)'));
  return link;
}

// The full title and the summary. Short texts are shown directly; long ones
// are folded into a <details> element, the browser's built-in "click to open".
const LONG_TEXT = 400;

function billTexts(bill) {
  const blocks = [];
  // No point repeating the full title if it is the same as the heading.
  if (bill.title && bill.title !== bill.shortTitle) {
    blocks.push(textBlock('Fuld titel', bill.title));
  }
  if (bill.resume) {
    blocks.push(textBlock('Resumé', bill.resume));
  }
  return blocks;
}

function textBlock(label, text) {
  if (text.length <= LONG_TEXT) {
    const block = el('p', 'detail__text');
    block.append(el('strong', '', `${label}: `), text);
    return block;
  }
  const details = el('details', 'detail__text');
  details.append(el('summary', '', label), el('p', '', text));
  return details;
}

// Explains the four seat styles and repeats the totals as text.
function legend(counts) {
  const list = el('ul', 'legend');
  for (const type of VOTE_TYPES) {
    const item = el('li', 'legend__item');
    item.append(seatIcon(type.key), el('span', '', type.label), el('strong', '', String(counts[type.key])));
    list.append(item);
  }
  return list;
}
