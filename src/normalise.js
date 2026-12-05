// Turns the API's shapes into the simple JSON our frontend uses.
// No fetching happens here: data in, tidier data out. That makes these
// functions easy to read and easy to test.

import { parseBiografi } from './biografi.js';

// The API's Danish labels → the four short keys we use everywhere.
const BALLOT_KEYS = {
  'For': 'for',
  'Imod': 'against',
  'Hverken for eller imod': 'neither',
  'Fravær': 'absent',
};

// Input:  the rows from /api/Stemmetype, e.g. [{ id: 1, type: 'For' }, ...]
// Output: { 1: 'for', 2: 'against', 3: 'absent', 4: 'neither' }
// We match on the label, so no id is hardcoded anywhere in this project.
export function makeBallotLookup(ballotTypes) {
  const lookup = {};
  for (const { id, type } of ballotTypes) {
    if (!BALLOT_KEYS[type]) {
      throw new Error(`The API has a vote type we do not know: "${type}".`);
    }
    lookup[id] = BALLOT_KEYS[type];
  }
  return lookup;
}

// Input:  rows from /api/Afstemningstype
// Output: { 1: 'Endelig vedtagelse', ... }
export function makeVoteTypeLookup(voteTypes) {
  return Object.fromEntries(voteTypes.map(({ id, type }) => [id, type]));
}

// One "Aktør" row → one MP in our shape.
export function normaliseMp(actor) {
  return { mpId: actor.id, name: actor.navn, ...parseBiografi(actor.biografi) };
}

// Used when an MP is somehow missing from the directory.
function unknownMp(id) {
  return { mpId: id, name: 'Ukendt medlem', party: '?', partyName: 'Ukendt parti', photo: null };
}

export function countVotes(votes) {
  const counts = { for: 0, against: 0, neither: 0, absent: 0 };
  for (const row of votes) counts[row.vote] += 1;
  return counts;
}

// The letter a bill number starts with → the folder its page lives in on ft.dk.
const BILL_FOLDERS = {
  L: 'lovforslag',         // bills
  B: 'beslutningsforslag', // motions for resolution
  V: 'vedtagelse',         // "forslag til vedtagelse"
};

// ("L 36 B", "20261") → "https://www.ft.dk/samling/20261/lovforslag/L36B/index.htm"
// Returns null for kinds of cases we do not know the address pattern for.
export function billUrl(number, sessionCode) {
  const folder = BILL_FOLDERS[number.split(' ')[0]];
  if (!folder || !sessionCode) return null;
  return `https://www.ft.dk/samling/${sessionCode}/${folder}/${number.replaceAll(' ', '')}/index.htm`;
}

// Builds one complete vote.
//   raw         – an "Afstemning" row with Sagstrin/Sag/Periode expanded
//   ballots     – its "Stemme" rows
//   mpDirectory – { [aktørid]: MP } (see realVotes.js)
//   lookups     – { ballot, voteType } from the two functions above
export function normaliseVote(raw, ballots, mpDirectory, lookups) {
  // "?." means "if the thing on the left is missing, give undefined instead
  // of crashing". Some votes might not have a bill attached.
  const step = raw.Sagstrin;
  const bill = step?.Sag;
  const session = bill?.Periode;

  const votes = ballots.map((ballot) => ({
    ...(mpDirectory[ballot.aktørid] || unknownMp(ballot.aktørid)),
    vote: lookups.ballot[ballot.typeid] || 'absent',
  }));

  return {
    id: raw.id,
    number: raw.nummer,
    date: step?.dato ? step.dato.slice(0, 10) : null, // "2026-11-12T00:00:00" → "2026-11-12"
    reading: step?.titel || '',
    type: lookups.voteType[raw.typeid] || '',
    passed: raw.vedtaget,
    bill: {
      number: bill?.nummer || '',
      shortTitle: (bill?.titelkort || '').trim(),
      title: (bill?.titel || '').trim(),
      resume: (bill?.resume || '').trim(),
      session: session?.titel || '',
      sessionCode: session?.kode || '', // e.g. "20261"
      url: billUrl(bill?.nummer || '', session?.kode),
    },
    counts: countVotes(votes),
    votes,
  };
}
