// How each party has voted on the bills behind each statement.
//
// Pure counting, like mpStats.js: hand it the votes, get the figures
// back. Nothing here decides what a statement means — statements.js does
// that, by hand. This file only adds up.
//
// It counts parties, not members. Members vote with their group almost
// every time, so a per-member figure here would be 179 copies of the
// same twelve answers. The interesting variation is between what a party
// said and what it did, which is a party-level question.

import { STATEMENTS, statementById } from './statements.js';

// What a party did on one bill, worked out from its members' rows.
//
// A party has a position if anyone in it turned up. The position is
// whatever most of those present chose; a tie counts as no position,
// which is rare enough to be honest about rather than to round away.
function partyPositions(vote) {
  const parties = new Map();

  for (const row of vote.votes || []) {
    let party = parties.get(row.party);
    if (!party) {
      party = { party: row.party, partyName: row.partyName, for: 0, against: 0, neither: 0, absent: 0 };
      parties.set(row.party, party);
    }
    party[row.vote] += 1;
  }

  for (const party of parties.values()) {
    const cast = [['for', party.for], ['against', party.against], ['neither', party.neither]]
      .sort((a, b) => b[1] - a[1]);
    const [top, second] = cast;
    party.position = top[1] === 0 || top[1] === second[1] ? null : top[0];
  }

  return parties;
}

// Was this vote actually a disagreement?
//
// Most of them were not. The Folketing settles the bulk of its business
// in committee, so a bill usually reaches the floor with everyone behind
// it. A statement built out of such bills puts every party at 100 %,
// which says nothing — so the count is carried through to the page and
// printed next to the figures rather than quietly left out.
const CONTESTED = 0.10;

export function isContested(vote) {
  const cast = (vote.counts?.for || 0) + (vote.counts?.against || 0);
  if (cast === 0) return false;
  return Math.min(vote.counts.for, vote.counts.against) / cast >= CONTESTED;
}

// Does this count as agreeing with the statement?
//
// The direction comes from statements.js: on a bill marked -1 a yes
// means the opposite of the statement, so the answer flips.
function agrees(position, direction) {
  if (position !== 'for' && position !== 'against') return null;
  const yes = position === 'for';
  return direction === 1 ? yes : !yes;
}

// Every statement with a row per party. The rows are what the list page
// and the statement page both lead with.
export function buildStatementStats(votes) {
  const byNumber = new Map();
  for (const vote of votes) {
    // Several readings of the same bill can be voted on. The newest
    // vote is the one that decided it, and the list runs newest first.
    if (!byNumber.has(vote.bill?.number)) byNumber.set(vote.bill?.number, vote);
  }

  return STATEMENTS.map((statement) => {
    const parties = new Map();
    let found = 0;
    let contestedBills = 0;

    for (const [number, direction] of statement.bills) {
      const vote = byNumber.get(number);
      if (!vote) continue;
      found += 1;
      if (isContested(vote)) contestedBills += 1;

      for (const party of partyPositions(vote).values()) {
        let row = parties.get(party.party);
        if (!row) {
          row = {
            party: party.party,
            partyName: party.partyName,
            agreed: 0,
            disagreed: 0,
            noPosition: 0,
          };
          parties.set(party.party, row);
        }

        const verdict = agrees(party.position, direction);
        if (verdict === true) row.agreed += 1;
        else if (verdict === false) row.disagreed += 1;
        else row.noPosition += 1;
      }
    }

    return {
      id: statement.id,
      title: statement.title,
      bills: found,
      contested: contestedBills,
      parties: [...parties.values()].map(withShare).sort(byAgreement),
    };
  });
}

// The share of the bills where the party took a side that it came down
// on the statement's side. Bills where it had no position are left out
// of the denominator, and the denominator is always carried along so a
// page can print "3 af 4" rather than a bare percentage.
function withShare(row) {
  const took = row.agreed + row.disagreed;
  return { ...row, took, share: took > 0 ? row.agreed / took : null };
}

function byAgreement(a, b) {
  if (a.share === null && b.share === null) return a.partyName.localeCompare(b.partyName, 'da');
  if (a.share === null) return 1;
  if (b.share === null) return -1;
  return b.share - a.share || a.partyName.localeCompare(b.partyName, 'da');
}

// One statement, with every bill behind it and how each party came down
// on it. This is the evidence the statement page prints under the
// figures, so that the figures can be argued with.
export function buildStatementDetail(votes, id) {
  const statement = statementById(id);
  if (!statement) return null;

  const stats = buildStatementStats(votes).find((row) => row.id === id);
  const byNumber = new Map();
  for (const vote of votes) {
    if (!byNumber.has(vote.bill?.number)) byNumber.set(vote.bill?.number, vote);
  }

  const bills = [];
  for (const [number, direction, note] of statement.bills) {
    const vote = byNumber.get(number);
    if (!vote) continue;

    bills.push({
      number,
      direction,
      note: note || null,
      contested: isContested(vote),
      voteId: vote.id,
      date: vote.date,
      passed: vote.passed,
      lead: vote.bill.lead,
      shortTitle: vote.bill.shortTitle,
      parties: [...partyPositions(vote).values()].map((party) => ({
        party: party.party,
        partyName: party.partyName,
        position: party.position,
        agrees: agrees(party.position, direction),
        for: party.for,
        against: party.against,
        neither: party.neither,
        absent: party.absent,
      })),
    });
  }

  return { ...stats, bills };
}
