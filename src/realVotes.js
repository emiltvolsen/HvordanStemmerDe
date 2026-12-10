// The "real" data source: combines ftApi (fetch), normalise (tidy up) and
// cache (remember). votesService.js calls the two exported functions.

import { cached, readCache, writeCache } from './cache.js';
import { fetchBallots, fetchBallotTypes, fetchCaseActors, fetchCaseSubjects, fetchCurrentSession, fetchMps, fetchVote, fetchVotesSince, fetchVoteTypes } from './ftApi.js';
import { makeBallotLookup, makeVoteTypeLookup, normaliseMp, normaliseVote } from './normalise.js';

const MINUTE = 60 * 1000;
const LIST_MAX_AGE = 30 * MINUTE;        // look for new votes at most every 30 min
const LOOKUPS_MAX_AGE = 24 * 60 * MINUTE; // the type tables almost never change
const SESSION_MAX_AGE = 24 * 60 * MINUTE; // which session we are in changes once a year
const FOREVER = Infinity;                 // a finished vote does not change

// Bumped whenever the shape of a stored vote changes. It is part of every
// cache key, so old files are simply ignored instead of being served with
// fields the frontend no longer expects. Saves having to delete data/.
const SHAPE = 2;

// Used only if the API cannot tell us when the current session started.
const FALLBACK_SINCE = '2026-10-06';

// The list shows every vote from this date onwards.
//
// Normally that is the day the current parliamentary session opened, which
// the API tells us. SINCE_DATE in .env overrides it, e.g. to look further
// back. The answer is remembered for a day, so we ask once per day.
export function getSinceDate() {
  const override = (process.env.SINCE_DATE || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(override)) return override;

  return cached('since-date', SESSION_MAX_AGE, async () => {
    const session = await fetchCurrentSession();
    // startdato looks like "2026-10-06T12:00:00"; we only want the date.
    return session?.startdato?.slice(0, 10) || FALLBACK_SINCE;
  });
}

// The two small id → label tables, straight from the API.
function getLookups() {
  return cached('lookups', LOOKUPS_MAX_AGE, async () => ({
    ballot: makeBallotLookup(await fetchBallotTypes()),
    voteType: makeVoteTypeLookup(await fetchVoteTypes()),
  }));
}

// The MP directory works like a phone book: { [id]: MP }. The same ~179
// people vote every time, so we look each person up once and reuse them.
// Only ids we have never seen are fetched from the API.
async function getMpDirectory(ids) {
  const directory = (await readCache('mps'))?.value || {};
  const missing = ids.filter((id) => !directory[id]);

  if (missing.length > 0) {
    for (const actor of await fetchMps(missing)) {
      directory[actor.id] = normaliseMp(actor);
    }
    await writeCache('mps', directory);
  }
  return directory;
}

// raw "Afstemning" row → our complete vote (with all 179 MPs).
async function buildVote(raw) {
  const lookups = await getLookups();
  const ballots = await fetchBallots(raw.id);
  const directory = await getMpDirectory(ballots.map((ballot) => ballot.aktørid));

  // Who proposed the bill, and what it is about. Both hang off the case,
  // and not every vote has one.
  const caseId = raw.Sagstrin?.Sag?.id;
  const caseActors = caseId ? await fetchCaseActors(caseId) : [];
  const caseSubjects = caseId ? await fetchCaseSubjects(caseId) : [];

  return normaliseVote(raw, ballots, directory, lookups, caseActors, caseSubjects);
}

// Every vote since the session opened, complete with the MP rows.
//
// The same votes the list is built from — each one is already on disk, so
// this costs nothing beyond reading the files.
export async function listRealVotesInFull() {
  const since = await getSinceDate();
  const full = [];
  for (const raw of await fetchVotesSince(since)) {
    full.push(await cached(`vote-${raw.id}-v${SHAPE}`, FOREVER, () => buildVote(raw)));
  }
  return full;
}

// Every vote since the session opened, as summaries (no "votes" array).
export async function listRealVotes() {
  const since = await getSinceDate();

  // The date is part of the cache key, so changing SINCE_DATE does not
  // serve you yesterday's list for a different starting point.
  return cached(`votes-list-v${SHAPE}-${since}`, LIST_MAX_AGE, async () => {
    const summaries = [];
    // One vote at a time, to be polite to the API. Votes we already have
    // on disk cost nothing, so only brand-new votes cause requests.
    for (const raw of await fetchVotesSince(since)) {
      const full = await cached(`vote-${raw.id}-v${SHAPE}`, FOREVER, () => buildVote(raw));
      const { votes, ...summary } = full;
      summaries.push(summary);
    }
    return summaries;
  });
}

// One complete vote, or null if the API has no vote with that id.
export function getRealVote(id) {
  return cached(`vote-${id}-v${SHAPE}`, FOREVER, async () => {
    const raw = await fetchVote(id);
    return raw ? buildVote(raw) : null;
  });
}
