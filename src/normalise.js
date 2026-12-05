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

// Roles a person can have on a case (from /api/SagAktørRolle).
const ROLE_MINISTER_TITLE = 14; // "Minister": the office, e.g. "justitsministeren"
const ROLE_PRIVATE_PROPOSER = 16; // "Forslagsstiller (priv.)": MPs
const ROLE_GOVERNMENT_PROPOSER = 19; // "Forslagsstiller (reg.)": the minister

// Who put the bill forward.
//
// A government bill has one proposer (role 19) plus the job title (role 14),
// which together read "klima-, energi- og forsyningsminister Samira Nawa".
// A private bill has a list of MPs (role 16) and no job title, even though
// the responsible ministry is listed too — that ministry did not propose it.
//
//   actors      – rows from /api/SagAktør for this case
//   mpDirectory – { [aktørid]: MP }, used to add the party where we know it
export function normaliseProposedBy(actors, mpDirectory) {
  const withRole = (roleId) => actors.filter((row) => row.rolleid === roleId);

  const government = withRole(ROLE_GOVERNMENT_PROPOSER);
  const chosen = government.length > 0 ? government : withRole(ROLE_PRIVATE_PROPOSER);
  if (chosen.length === 0) return null;

  const people = chosen.map((row) => ({
    name: row.Aktør?.navn || 'Ukendt',
    party: mpDirectory[row.Aktør?.id]?.party || null,
  }));

  return {
    kind: government.length > 0 ? 'government' : 'private',
    // "klima-, energi- og forsyningsministeren" → "klima-, energi- og forsyningsminister"
    title: government.length > 0
      ? (withRole(ROLE_MINISTER_TITLE)[0]?.Aktør?.gruppenavnkort || null)
      : null,
    people,
  };
}

// Builds one complete vote.
//   raw         – an "Afstemning" row with Sagstrin/Sag/Periode expanded
//   ballots     – its "Stemme" rows
//   mpDirectory – { [aktørid]: MP } (see realVotes.js)
//   lookups     – { ballot, voteType } from the two functions above
export function normaliseVote(raw, ballots, mpDirectory, lookups, caseActors = []) {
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
      proposedBy: normaliseProposedBy(caseActors, mpDirectory),
      url: billUrl(bill?.nummer || '', session?.kode),
    },
    counts: countVotes(votes),
    votes,
  };
}
