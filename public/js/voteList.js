// Draws the list of votes (and its loading skeletons).

import { el, formatDate, VOTE_TYPES } from './dom.js';

// Grey placeholder cards shown while the data is on its way. They have the
// same rough shape as real cards, so the page does not jump when data arrives.
export function renderSkeletons(listEl, count = 6) {
  const items = [];
  for (let i = 0; i < count; i++) {
    const item = el('li', 'story skeleton');
    item.setAttribute('aria-hidden', 'true'); // screen readers get the status text instead
    item.append(
      el('div', 'skeleton__line skeleton__line--short'),
      el('div', 'skeleton__line'),
      el('div', 'skeleton__line skeleton__line--medium'),
    );
    items.push(item);
  }
  listEl.replaceChildren(...items);
}

export function renderVotes(listEl, votes) {
  listEl.replaceChildren(...votes.map(voteCard));
}

// One story in the stream.
//
// Laid out the way a news site lists its latest items: a small line of
// facts on top (the "kicker"), then the headline, then one or two lines
// of summary, then the numbers. No box around it — a thin rule between
// one story and the next is enough, and it keeps the page quieter.
function voteCard(vote) {
  const card = el('li', 'story');

  // Kicker: "3. december 2026 · ✓ Vedtaget · L 49 · 3. behandling"
  const kicker = el('p', 'story__kicker');
  const date = el('time', '', formatDate(vote.date));
  if (vote.date) date.dateTime = vote.date;
  kicker.append(
    date,
    resultBadge(vote.passed),
    el('strong', 'story__bill', vote.bill.number || 'Uden nummer'),
    el('span', '', vote.reading),
  );

  // The headline is the link. CSS stretches it over the whole story, so
  // you can click anywhere, but screen readers hear one clear link text.
  const title = el('h3', 'story__title');
  const link = el('a', '', headline(vote.bill));
  link.href = `#vote/${vote.id}`;
  title.append(link);

  card.append(kicker, title);

  const under = underLine(vote.bill);
  if (under) card.append(el('p', 'story__official', under));

  card.append(countsList(vote.counts), countsBar(vote.counts));
  return card;
}

// What the story is called.
//
// Folketinget writes a plain-Danish résumé for almost every bill, and its
// first sentence says what the bill is for: "Formålet med forslaget er at
// styrke beredskabet i drikkevands- og spildevandssektoren." The official
// title says the same thing in the language of the law:
// "Om beredskab i vandsektoren." The first is the one a reader can use,
// so it leads; the official title moves to the line underneath.
function headline(bill) {
  return bill.lead || bill.shortTitle || bill.title || 'Uden titel';
}

// The quiet line under the headline.
//
// Normally the official short title, so the formal wording is still
// there. For the handful of bills with no résumé the short title is
// already the headline, and the full title goes here instead.
function underLine(bill) {
  if (bill.lead) return bill.shortTitle || '';
  if (bill.title && bill.title !== bill.shortTitle) return bill.title;
  return '';
}

// "✓ Vedtaget" or "✗ Forkastet": a symbol and a word, so the result
// never depends on telling green from red.
export function resultBadge(passed) {
  return passed
    ? el('span', 'badge badge--passed', '✓ Vedtaget')
    : el('span', 'badge badge--rejected', '✗ Forkastet');
}

// The four numbers as text: "For 93", "Imod 15", ...
function countsList(counts) {
  const list = el('ul', 'counts');
  for (const type of VOTE_TYPES) {
    const item = el('li', `counts__item counts__item--${type.key}`);
    const label = el('span', 'counts__label', type.shortLabel || type.label);
    if (type.shortLabel) label.title = type.label;
    item.append(label, el('strong', '', String(counts[type.key])));
    list.append(item);
  }
  return list;
}

// A thin coloured bar showing the same four numbers as proportions.
// It repeats what the text already says, so it is hidden from screen readers.
function countsBar(counts) {
  const bar = el('div', 'counts-bar');
  bar.setAttribute('aria-hidden', 'true');
  for (const type of VOTE_TYPES) {
    if (counts[type.key] === 0) continue;
    const segment = el('span', `counts-bar__segment vote-bg--${type.key}`);
    segment.style.flexGrow = counts[type.key]; // 93 parts for, 15 parts against, ...
    bar.append(segment);
  }
  return bar;
}
