// How each member of parliament has voted, counted up across every vote.
//
// The vote pages answer "who voted what on this bill". This file answers
// the other direction: "what does this person's voting look like, all
// told". It is pure counting — hand it the votes, get the figures back.

import { OTHER } from './categories.js';

const EMPTY = () => ({ for: 0, against: 0, neither: 0, absent: 0 });

// Every MP in the votes, with their totals and a breakdown per subject.
//
// Members are counted only in the votes they actually appear in. Someone
// who took their seat in November is not marked absent for October, which
// is the difference between a fair figure and a misleading one.
export function buildMpStats(votes) {
  const people = new Map();

  for (const vote of votes) {
    const subjects = vote.bill?.categories?.length ? vote.bill.categories : [OTHER];

    for (const row of vote.votes || []) {
      let person = people.get(row.mpId);
      if (!person) {
        person = {
          mpId: row.mpId,
          name: row.name,
          party: row.party,
          partyName: row.partyName,
          total: 0,
          counts: EMPTY(),
          subjects: {},
        };
        people.set(row.mpId, person);
      }

      // A member can change party mid-session; the latest row wins, and
      // the list runs newest first, so the first one we see is the latest.
      person.total += 1;
      person.counts[row.vote] += 1;

      // A bill can sit under more than one subject, so it counts under
      // each of them. That means the subject figures add up to more than
      // the total, which is why they are only ever shown on their own.
      for (const subject of subjects) {
        person.subjects[subject] ??= EMPTY();
        person.subjects[subject][row.vote] += 1;
      }
    }
  }

  return [...people.values()].map(withDerived).sort(byAttendance);
}

// The two figures the page leads with, worked out once here rather than
// in the browser: how often they turn up, and the subject they say yes
// and no to most.
function withDerived(person) {
  const cast = person.total - person.counts.absent;
  return {
    ...person,
    cast,
    // A share, not a percentage: the frontend decides how to show it.
    attendance: person.total > 0 ? cast / person.total : 0,
    mostFor: topSubject(person.subjects, 'for'),
    mostAgainst: topSubject(person.subjects, 'against'),
  };
}

// The subject this person voted `which` on most often, or null if they
// never did. Ties go to the subject with the fewer votes overall, since
// voting against 3 of 4 health bills says more than 3 of 30 tax bills.
function topSubject(subjects, which) {
  let best = null;

  for (const [name, counts] of Object.entries(subjects)) {
    const n = counts[which];
    if (n === 0) continue;

    const total = counts.for + counts.against + counts.neither + counts.absent;
    if (!best || n > best.count || (n === best.count && total < best.of)) {
      best = { subject: name, count: n, of: total };
    }
  }

  return best;
}

// Most diligent first; then by name, so the order never wobbles between
// two people with the same record.
function byAttendance(a, b) {
  return b.attendance - a.attendance || a.name.localeCompare(b.name, 'da');
}

// One member: the same figures as the list, plus every vote they took
// part in. Returns null if nobody in the votes has that id.
//
// The vote rows are trimmed down to what the page shows. Sending the
// whole bill would mean sending its résumé and tags 53 times over.
export function buildMpDetail(votes, mpId) {
  const person = buildMpStats(votes).find((mp) => mp.mpId === mpId);
  if (!person) return null;

  const theirs = [];
  for (const vote of votes) {
    const row = (vote.votes || []).find((entry) => entry.mpId === mpId);
    if (!row) continue;

    theirs.push({
      id: vote.id,
      date: vote.date,
      reading: vote.reading,
      passed: vote.passed,
      vote: row.vote,
      counts: vote.counts,
      bill: {
        number: vote.bill.number,
        lead: vote.bill.lead,
        shortTitle: vote.bill.shortTitle,
        title: vote.bill.title,
        categories: vote.bill.categories,
      },
    });
  }

  return { ...person, votes: theirs };
}
