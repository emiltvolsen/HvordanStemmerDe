// The one place the rest of the app asks for vote data.
// server.js never needs to know whether the data is fake or real.

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { getRealVote, getSinceDate, listRealVotes, listRealVotesInFull } from './realVotes.js';

const FIXTURE_PATH = path.join(import.meta.dirname, '..', 'fixtures', 'fake-votes.json');

// "fake" or "real". Anything else (or nothing) counts as "fake".
export function getDataSource() {
  return process.env.DATA_SOURCE === 'real' ? 'real' : 'fake';
}

// The fake source: every vote in the fixture, with all MP rows.
async function loadFixture() {
  // Reading as "utf8" keeps æ, ø and å intact.
  return JSON.parse(await readFile(FIXTURE_PATH, 'utf8'));
}

// Newest date first; on the same day, the highest id first.
function newestFirst(a, b) {
  return (b.date || '').localeCompare(a.date || '') || b.id - a.id;
}

// The date the list starts at, or null when we are on fake data.
export function getSince() {
  return getDataSource() === 'real' ? getSinceDate() : null;
}

// For the list page: every vote, but without the heavy "votes" array.
export async function listVotes() {
  let summaries;
  if (getDataSource() === 'real') {
    summaries = await listRealVotes();
  } else {
    summaries = (await loadFixture()).map(({ votes, ...summary }) => summary);
  }
  return [...summaries].sort(newestFirst); // [...copy] so the cached array is left alone
}

// For the members page: every vote with its MP rows, newest first.
// Heavy (53 votes × 179 people), so only the statistics use it.
export async function listVotesInFull() {
  const full = getDataSource() === 'real' ? await listRealVotesInFull() : await loadFixture();
  return [...full].sort(newestFirst);
}

// For the detail page: one full vote, or null if the id does not exist.
export async function getVote(id) {
  if (getDataSource() === 'real') {
    return getRealVote(id);
  }
  const all = await loadFixture();
  return all.find((vote) => vote.id === id) || null;
}
