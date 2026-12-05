// Draws the list of votes (and its loading skeletons).

import { el, formatDate, VOTE_TYPES } from './dom.js';

// Grey placeholder cards shown while the data is on its way. They have the
// same rough shape as real cards, so the page does not jump when data arrives.
export function renderSkeletons(listEl, count = 6) {
  const items = [];
  for (let i = 0; i < count; i++) {
    const item = el('li', 'vote-card skeleton');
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

// One <li> card for one vote.
function voteCard(vote) {
  const card = el('li', 'vote-card');

  // Top row: "L 36 B · 3. behandling · 12. november 2026" and the result badge.
  const top = el('div', 'vote-card__top');
  const facts = el('p', 'vote-card__facts');
  const date = el('time', '', formatDate(vote.date));
  if (vote.date) date.dateTime = vote.date;
  facts.append(
    el('strong', 'vote-card__bill', vote.bill.number || 'Uden nummer'),
    el('span', '', vote.reading),
    date,
  );
  top.append(facts, resultBadge(vote.passed));

  // The title is the link. CSS stretches it over the whole card, so the
  // entire card is clickable but screen readers hear one clear link text.
  const title = el('h3', 'vote-card__title');
  const link = el('a', '', vote.bill.shortTitle || vote.bill.title || 'Uden titel');
  link.href = `#vote/${vote.id}`;
  title.append(link);

  const meta = el('p', 'vote-card__meta',
    [`Afstemning nr. ${vote.number}`, vote.type, vote.bill.session && `Samling ${vote.bill.session}`]
      .filter(Boolean).join(' · '));

  card.append(top, title, meta, countsList(vote.counts), countsBar(vote.counts));
  return card;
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
