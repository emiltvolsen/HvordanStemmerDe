// Searching the list of votes on the front page.
//
// Like mpSearch.js, this file only decides *what matches*. main.js does the
// drawing. Keeping the two apart means the rule lives in one place.

// Lower-case the Danish way, so "Bøger" matches "bøger".
function lower(text) {
  return String(text || '').toLocaleLowerCase('da');
}

// Everything about one vote that you can search in, as one long string.
function haystack(vote) {
  return lower([
    vote.bill.number,
    vote.bill.shortTitle,
    vote.bill.title,
    vote.bill.resume,
    vote.reading,
    vote.type,
    vote.bill.session,
    // who proposed it, so "Samira" or "minister" finds their bills
    vote.bill.proposedBy?.title,
    ...(vote.bill.proposedBy?.people || []).map((person) => `${person.name} ${person.party || ''}`),
    vote.passed ? 'vedtaget' : 'forkastet',
    // our categories and Folketinget's own tags behind them, so "sundhed"
    // or "dopingnævn" both find something
    ...(vote.bill.categories || []),
    ...(vote.bill.subjects || []),
    `nr. ${vote.number}`,
  ].filter(Boolean).join(' · '));
}

// Turns what you typed into a test: (vote) => true / false.
// Returns null for an empty box, which means "show everything".
export function makeVoteMatcher(query) {
  const wanted = lower(query).trim();
  if (!wanted) return null;

  // Spaces removed, so typing "l36" also finds "L 36 B".
  const tight = wanted.replaceAll(' ', '');

  return (vote) => haystack(vote).includes(wanted)
    || lower(vote.bill.number).replaceAll(' ', '').includes(tight);
}
