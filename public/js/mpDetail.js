// The page for one member: their record, subject by subject, and every
// vote they took part in.
//
// main.js calls showMp(id) when the address says #medlem/123.

import { fetchMp } from './api.js';
import { el, formatDate, renderMessage, VOTE_TYPES } from './dom.js';

const content = document.querySelector('#mp-content');
const message = document.querySelector('#mp-message');
const status = document.querySelector('#mp-status');

// What the page is showing, so a change of filter does not refetch.
let current = null;

// "cast" = only the votes they actually took part in, which is what the
// page opens on; "all" adds the ones they were absent from.
let showing = 'cast';

// The subject chosen in the table, or null for all of them.
let subject = null;

// What to put the keyboard back on after a redraw, since drawing throws
// the old elements away and the focus with them.
let refocus = null;

export async function showMp(mpId) {
  message.hidden = true;
  content.replaceChildren();
  status.textContent = 'Henter medlem…';

  // A different person starts with a clean slate.
  showing = 'cast';
  subject = null;
  refocus = null;

  try {
    current = await fetchMp(mpId);
    status.textContent = '';
    draw();
  } catch (error) {
    current = null;
    status.textContent = '';
    renderMessage(message, 'Medlemmet kunne ikke hentes', error.message,
      () => showMp(mpId));
  }
}

function draw() {
  const mp = current;
  document.title = `${mp.name} – Hvordan stemmer de?`;

  const rows = chosen(mp);

  content.replaceChildren(
    header(mp),
    recordBar(mp),
    recordList(mp),
    subjectTable(mp),
    voteFilter(mp, rows.length),
    voteList(rows),
  );

  // The old element is gone, so find the new one in its place.
  if (refocus) {
    content.querySelector(refocus)?.focus({ preventScroll: true });
    refocus = null;
  }
}

// The two filters together: the menu decides whether absences count, the
// table decides which subject. Either can be off.
function chosen(mp) {
  return mp.votes.filter((vote) =>
    (showing === 'all' || vote.vote !== 'absent')
    && (!subject || (vote.bill.categories || []).includes(subject)));
}

// Clicking the same subject twice turns the filter off again, which is
// what a pressed button should do.
function chooseSubject(name) {
  subject = subject === name ? null : name;
  refocus = `[data-subject="${cssEscape(name)}"]`;
  draw();

  // On a phone the table fills the screen, so the list it filters would
  // be left out of sight. Bring it up — gently, unless movement is off.
  const heading = content.querySelector('#mp-votes-heading');
  heading?.scrollIntoView({
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 'auto'
      : 'smooth',
    block: 'start',
  });
}

// Subject names hold spaces and commas, so they need escaping before
// they go into a selector. CSS.escape does it; older browsers get a
// workable fallback.
function cssEscape(value) {
  return window.CSS?.escape ? CSS.escape(value) : value.replaceAll('"', '\\"');
}

function header(mp) {
  const box = el('header', 'mp-page__head');

  const badge = el('span', 'mp__initials mp-page__initials', initials(mp.name));
  badge.setAttribute('aria-hidden', 'true');

  const who = el('div', 'mp-page__who');
  who.append(el('h2', 'mp-page__name', mp.name));
  who.append(el('p', 'mp-page__party', mp.partyName));
  who.append(el('p', 'mp-page__summary',
    `Har stemt i ${mp.cast} af ${mp.total} afstemninger (${Math.round(mp.attendance * 100)} %).`));

  box.append(badge, who);
  return box;
}

function initials(name) {
  const parts = name.split(/\s+/).filter(Boolean);
  return `${parts[0]?.[0] || ''}${parts.length > 1 ? parts.at(-1)[0] : ''}`.toUpperCase();
}

function recordBar(mp) {
  const bar = el('div', 'mp__bar mp-page__bar');
  bar.setAttribute('aria-hidden', 'true');
  for (const { key } of VOTE_TYPES) {
    const share = mp.total > 0 ? mp.counts[key] / mp.total : 0;
    if (share === 0) continue;
    const part = el('span', `mp__part mp__part--${key}`);
    part.style.width = `${share * 100}%`;
    bar.append(part);
  }
  return bar;
}

function recordList(mp) {
  const list = el('ul', 'mp__counts mp-page__counts');
  for (const { key, label, shortLabel } of VOTE_TYPES) {
    const item = el('li', `mp__count mp__count--${key}`);
    item.append(el('span', 'mp__count-label', shortLabel || label));
    item.append(el('span', 'mp__count-number', String(mp.counts[key])));
    list.append(item);
  }
  return list;
}

// The breakdown per subject. A real table, because that is what it is:
// rows you read across and columns you compare down.
function subjectTable(mp) {
  const names = Object.keys(mp.subjects)
    .sort((a, b) => a.localeCompare(b, 'da'));

  const box = el('section', 'mp-page__section');
  box.append(el('h3', '', 'Fordelt på emner'));

  if (names.length === 0) {
    box.append(el('p', 'note', 'Ingen afstemninger at fordele endnu.'));
    return box;
  }

  box.append(el('p', 'note',
    'Tryk på et emne for kun at se lovforslagene derfra. Et lovforslag kan høre '
    + 'til flere emner, så tallene her lægger sammen til mere end det samlede '
    + 'antal afstemninger.'));

  const table = el('table', 'subject-table');
  const head = el('tr');
  head.append(el('th', '', 'Emne'));
  for (const { label, shortLabel } of VOTE_TYPES) {
    const cell = el('th', 'subject-table__number', shortLabel || label);
    cell.scope = 'col';
    head.append(cell);
  }
  const thead = el('thead');
  thead.append(head);
  table.append(thead);

  const body = el('tbody');
  for (const name of names) {
    const counts = mp.subjects[name];
    const row = el('tr', subject === name ? 'is-chosen' : '');

    // The subject is a button, not a link: it changes what is on this
    // page rather than taking you to another one. aria-pressed tells a
    // screen reader whether the filter is on.
    const label = el('th');
    label.scope = 'row';
    const button = el('button', 'subject-table__pick', name);
    button.type = 'button';
    button.dataset.subject = name;
    button.setAttribute('aria-pressed', String(subject === name));
    button.addEventListener('click', () => chooseSubject(name));
    label.append(button);
    row.append(label);
    for (const { key } of VOTE_TYPES) {
      const cell = el('td', `subject-table__number subject-table__number--${key}`,
        String(counts[key]));
      // A zero is quieter than a number that matters.
      if (counts[key] === 0) cell.classList.add('is-zero');
      row.append(cell);
    }
    body.append(row);
  }
  table.append(body);
  box.append(table);
  return box;
}

function voteFilter(mp, shown) {
  const box = el('div', 'mp-page__filter');

  const field = el('div', 'search__field search__field--category');
  const label = el('label', 'search__label', 'Vis');
  label.htmlFor = 'mp-filter';
  field.append(label);

  const select = el('select', 'search__select');
  select.id = 'mp-filter';
  for (const [value, text] of [
    ['cast', `Kun hvor de stemte (${mp.cast})`],
    ['all', `Alle afstemninger (${mp.total})`],
  ]) {
    const option = el('option', '', text);
    option.value = value;
    select.append(option);
  }
  select.value = showing;
  select.addEventListener('change', () => {
    showing = select.value;
    draw();
    // The menu is redrawn, so put the keyboard back where it was.
    document.querySelector('#mp-filter')?.focus();
  });

  field.append(select);
  box.append(field);
  box.append(el('p', 'mp-page__count', `${shown} afstemninger`));

  if (subject) {
    const chip = el('button', 'chip', `${subject} ✕`);
    chip.type = 'button';
    chip.title = `Fjern emnefiltret (${subject})`;
    chip.addEventListener('click', () => {
      subject = null;
      draw();
    });
    box.append(chip);
  }

  return box;
}

function voteList(rows) {
  const box = el('section', 'mp-page__section');
  const heading = el('h3', '', subject ? `Afstemninger om ${subject}` : 'Afstemninger');
  heading.id = 'mp-votes-heading';
  box.append(heading);

  if (rows.length === 0) {
    box.append(el('p', 'note', subject
      ? `Ingen afstemninger om ${subject} at vise her. Prøv at vælge »Alle afstemninger« ovenfor.`
      : 'Ingen afstemninger at vise.'));
    return box;
  }

  const list = el('ol', 'mp-votes');
  list.append(...rows.map(voteRow));
  box.append(list);
  return box;
}

function voteRow(vote) {
  const item = el('li', `mp-vote mp-vote--${vote.vote}`);

  // What this person did, said in a word rather than only in colour.
  const label = VOTE_TYPES.find((type) => type.key === vote.vote);
  item.append(el('span', 'mp-vote__verdict', label?.shortLabel || label?.label || '?'));

  const main = el('div', 'mp-vote__main');

  const kicker = el('p', 'mp-vote__kicker');
  const date = el('time', '', formatDate(vote.date));
  if (vote.date) date.dateTime = vote.date;
  kicker.append(date, el('strong', '', vote.bill.number || 'Uden nummer'),
    el('span', '', vote.passed ? 'Vedtaget' : 'Forkastet'));
  main.append(kicker);

  const title = el('p', 'mp-vote__title');
  const link = el('a', '', vote.bill.lead || vote.bill.shortTitle || vote.bill.title || 'Uden titel');
  link.href = `#vote/${vote.id}`;
  title.append(link);
  main.append(title);

  if (vote.bill.categories?.length) {
    main.append(el('p', 'mp-vote__subjects', vote.bill.categories.join(' · ')));
  }

  item.append(main);
  return item;
}
