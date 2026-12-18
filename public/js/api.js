// The only file in the frontend that calls fetch — and only to our own backend.

async function getJson(url) {
  let response;
  try {
    response = await fetch(url);
  } catch {
    // fetch itself only fails when there is no connection at all, which
    // almost always means the server is not running. Say so plainly.
    throw new Error('Ingen forbindelse til serveren. Kører den? Start den med »npm run dev« i projektmappen.');
  }

  // Our backend always answers with JSON, also for errors: { error: "..." }.
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error || `Serveren svarede med fejl ${response.status}.`);
  }
  return data;
}

// → { source: 'fake' | 'real', votes: [...] }
export function fetchVotes() {
  return getJson('/api/votes');
}

// → one vote including its 179 MP rows
export function fetchVote(id) {
  return getJson(`/api/votes/${id}`);
}

// → { source, since, votes: <how many>, mps: [...] }
export function fetchMps() {
  return getJson('/api/mps');
}

// → one member, with every vote they took part in
export function fetchMp(mpId) {
  return getJson(`/api/mps/${mpId}`);
}

// → { source, since, votes, contested, statements: [...] }
export function fetchStatements() {
  return getJson('/api/statements');
}

// → one statement, with every bill behind it
export function fetchStatement(id) {
  return getJson(`/api/statements/${encodeURIComponent(id)}`);
}
