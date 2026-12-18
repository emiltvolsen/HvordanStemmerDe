// The list of statements: eleven claims, and how far the parties split
// on each of them.
//
// The order is by how contested the bills were, not alphabetically and
// not by how many bills there are. A statement whose bills all passed
// unanimously tells you nothing about who stands where, so it belongs at
// the bottom.

import { el } from './dom.js';

export function sortStatements(statements) {
  return [...statements].sort(
    (a, b) => b.contested - a.contested || b.bills - a.bills || a.title.localeCompare(b.title, 'da'),
  );
}

// The widest and narrowest agreement among the parties that took a side.
// Returns null when nobody did, which only happens if a statement has
// lost all its bills.
function spread(parties) {
  const shares = parties.filter((party) => party.share !== null).map((party) => party.share);
  if (shares.length === 0) return null;
  return { high: Math.max(...shares), low: Math.min(...shares) };
}

function percent(share) {
  return `${Math.round(share * 100)} %`;
}

// One line saying whether the parties actually disagreed. This is the
// figure the page exists for, so it is said in words rather than left to
// the reader to work out from a table.
function spreadLine(statement) {
  const range = spread(statement.parties);
  if (!range) return 'Ingen partier tog stilling.';
  if (range.high === range.low) {
    return range.high === 1
      ? 'Alle partier stemte på samme måde.'
      : `Alle partier landede på ${percent(range.high)}.`;
  }
  return `Partierne deler sig fra ${percent(range.high)} til ${percent(range.low)}.`;
}

export function renderStatements(listEl, statements) {
  listEl.replaceChildren();

  for (const statement of statements) {
    const item = el('li', 'statement');

    const heading = el('h3', 'statement__title');
    const link = el('a', '', statement.title);
    link.href = `#udsagn/${statement.id}`;
    heading.append(link);
    item.append(heading);

    const counts = statement.contested === 0
      ? `${statement.bills} forslag · ingen omstridte`
      : `${statement.bills} forslag · ${statement.contested} omstridt${statement.contested === 1 ? '' : 'e'}`;
    item.append(el('p', 'statement__counts', counts));
    item.append(el('p', 'statement__spread', spreadLine(statement)));

    listEl.append(item);
  }
}
