// The "Folketingsmedlemmer" page: one row per member, with their record
// across every vote in the session.
//
// Like the other list files, this one only draws. The counting happens in
// src/mpStats.js on the server, and main.js decides when to call us.

import { el, VOTE_TYPES } from './dom.js';
import { partyRank } from './parties.js';

// Lower-case the Danish way, so "Søren" matches "søren".
function lower(text) {
  return String(text || '').toLocaleLowerCase('da');
}

// The sort orders the menu offers. Each is a plain compare function, and
// each falls back to the name so two equal records never swap about.
const ORDERS = {
  cast: (a, b) => b.cast - a.cast || byName(a, b),
  absent: (a, b) => b.counts.absent - a.counts.absent || byName(a, b),
  name: byName,
  party: (a, b) => partyRank(a.party) - partyRank(b.party) || byName(a, b),
};

function byName(a, b) {
  return a.name.localeCompare(b.name, 'da');
}

export function sortMps(mps, order) {
  return [...mps].sort(ORDERS[order] || ORDERS.cast);
}

export function matchMps(mps, query) {
  const wanted = lower(query).trim();
  if (!wanted) return mps;
  return mps.filter((mp) =>
    lower(mp.name).includes(wanted)
    || lower(mp.party).includes(wanted)
    || lower(mp.partyName).includes(wanted));
}

export function renderMps(listEl, mps) {
  listEl.replaceChildren(...mps.map(mpRow));
}

function mpRow(mp) {
  const row = el('li', 'mp');

  const head = el('div', 'mp__head');
  head.append(initials(mp.name), nameAndParty(mp), attendance(mp));

  row.append(head, recordBar(mp), recordList(mp), subjects(mp));
  return row;
}

// Initials instead of a photo: ft.dk does not allow its portraits to be
// shown anywhere else. Marked as decoration, since the name is right
// beside it and a screen reader would only repeat it.
function initials(name) {
  const letters = name.split(/\s+/).filter(Boolean);
  const text = `${letters[0]?.[0] || ''}${letters.length > 1 ? letters.at(-1)[0] : ''}`;
  const badge = el('span', 'mp__initials', text.toUpperCase());
  badge.setAttribute('aria-hidden', 'true');
  return badge;
}

// The name is the link, and CSS stretches it over the whole row, so you
// can click anywhere — but a screen reader hears one clear link text.
function nameAndParty(mp) {
  const box = el('div', 'mp__who');
  const name = el('p', 'mp__name');
  const link = el('a', '', mp.name);
  link.href = `#medlem/${mp.mpId}`;
  name.append(link);
  box.append(name);
  const party = el('p', 'mp__party', mp.partyName);
  party.title = mp.party;
  box.append(party);
  return box;
}

// "51 af 53 afstemninger (96 %)" — the denominator matters, because a
// stand-in who sat for a fortnight is not the same as a full session.
function attendance(mp) {
  const box = el('div', 'mp__attendance');
  box.append(el('p', 'mp__share', `${Math.round(mp.attendance * 100)} %`));
  box.append(el('p', 'mp__of', `${mp.cast} af ${mp.total}`));
  return box;
}

// The same four colours as the seats in the chamber, as one bar.
function recordBar(mp) {
  const bar = el('div', 'mp__bar');
  bar.setAttribute('aria-hidden', 'true'); // the list below says the same

  for (const { key } of VOTE_TYPES) {
    const share = mp.total > 0 ? mp.counts[key] / mp.total : 0;
    if (share === 0) continue;
    const part = el('span', `mp__part mp__part--${key}`);
    part.style.width = `${share * 100}%`;
    bar.append(part);
  }
  return bar;
}

// The figures in words, so the bar is never the only way to read them.
function recordList(mp) {
  const list = el('ul', 'mp__counts');
  for (const { key, label, shortLabel } of VOTE_TYPES) {
    const item = el('li', `mp__count mp__count--${key}`);
    item.append(el('span', 'mp__count-label', shortLabel || label));
    item.append(el('span', 'mp__count-number', String(mp.counts[key])));
    list.append(item);
  }
  return list;
}

// What they say yes and no to most often.
function subjects(mp) {
  const box = el('div', 'mp__subjects');
  box.append(subjectLine('Oftest for', mp.mostFor, 'for'));
  box.append(subjectLine('Oftest imod', mp.mostAgainst, 'against'));
  return box;
}

function subjectLine(label, best, key) {
  const line = el('p', `mp__subject mp__subject--${key}`);
  line.append(el('span', 'mp__subject-label', `${label}:`));

  if (!best) {
    line.append(el('span', 'mp__subject-none', 'ingen'));
    return line;
  }

  line.append(el('span', 'mp__subject-name', best.subject));
  // "3 af 4" — without the denominator the number means very little.
  line.append(el('span', 'mp__subject-count', `${best.count} af ${best.of}`));
  return line;
}
