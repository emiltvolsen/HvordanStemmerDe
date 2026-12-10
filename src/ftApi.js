// Talks to Folketingets Åbne Data API (https://oda.ft.dk/api/).
// This file only fetches. It returns the API's own (Danish) shapes untouched;
// turning them into our simple JSON happens in normalise.js.

const BASE = 'https://oda.ft.dk/api';
const TIMEOUT_MS = 20_000;
const MP_CHUNK_SIZE = 40; // how many MP ids we ask for in one request

// Builds an address like
//   https://oda.ft.dk/api/Stemme?%24filter=afstemningid%20eq%2010614&%24format=json
// encodeURIComponent turns "$" into "%24" and "ø" into "%C3%B8" for us.
function buildUrl(resource, params = {}) {
  const query = Object.entries({ ...params, $format: 'json' })
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');
  return `${BASE}/${encodeURIComponent(resource)}?${query}`;
}

// An error that remembers it was the *other* server's fault.
// 502 is the HTTP status for "the server I depend on let me down".
function upstreamError(message) {
  const error = new Error(message);
  error.status = 502;
  return error;
}

async function fetchJson(url) {
  let response;
  try {
    // AbortSignal.timeout gives up after 20 s instead of waiting forever.
    response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (cause) {
    throw upstreamError(`Kunne ikke få forbindelse til Folketingets API (${cause.message}).`);
  }
  if (!response.ok) {
    throw upstreamError(`Folketingets API svarede med fejl ${response.status}.`);
  }
  return response.json();
}

// The API hands out at most 100 rows per request. If there are more, the
// answer includes "odata.nextLink": the address of the next page. We keep
// following it until there is none — like turning pages until the book ends.
async function fetchAllPages(resource, params) {
  const rows = [];
  let url = buildUrl(resource, params);
  while (url) {
    const page = await fetchJson(url);
    rows.push(...page.value);
    const next = page['odata.nextLink'];
    url = next ? next.replaceAll('$', '%24') : null;
  }
  return rows;
}

// Each vote comes with its bill attached: Afstemning → Sagstrin → Sag → Periode.
const VOTE_EXPAND = 'Sagstrin/Sag/Periode';

// Every vote held on or after `isoDate` ("2026-10-06"), newest first.
//
// OData wants dates written as datetime'2026-10-06T00:00:00'. The answer is
// paged, so fetchAllPages follows the pages for us: a parliamentary session
// has a few hundred votes, which is more than one page of 100.
export function fetchVotesSince(isoDate) {
  return fetchAllPages('Afstemning', {
    $filter: `Sagstrin/dato ge datetime'${isoDate}T00:00:00'`,
    $orderby: 'id desc',
    $expand: VOTE_EXPAND,
  });
}

// The parliamentary session (in Danish: "samling") that today falls inside.
// A session runs from the first Tuesday in October to the next one, so this
// is what "since the Folketing opened" means. Returns null if none matches.
export async function fetchCurrentSession() {
  const today = new Date().toISOString().slice(0, 10);
  const page = await fetchJson(buildUrl('Periode', {
    $filter: `type eq 'samling' and startdato le datetime'${today}T00:00:00'`
      + ` and slutdato ge datetime'${today}T00:00:00'`,
    $orderby: 'startdato desc',
    $top: 1,
  }));
  return page.value[0] || null;
}

// One vote by id, or null if it does not exist.
export async function fetchVote(id) {
  const page = await fetchJson(buildUrl('Afstemning', {
    $filter: `id eq ${id}`,
    $expand: VOTE_EXPAND,
  }));
  return page.value[0] || null;
}

// Who is attached to a case (sag): the proposing minister or MPs, the
// ministry, the committee it was sent to. A handful of rows per case.
//
// The nested $select keeps the answer small: without it each person would
// arrive with their full 10 KB biography.
export function fetchCaseActors(caseId) {
  return fetchAllPages('SagAktør', {
    $filter: `sagid eq ${caseId}`,
    $expand: 'Aktør',
    $select: 'rolleid,Aktør/id,Aktør/navn,Aktør/gruppenavnkort',
  });
}

// Folketinget's own subject tags for a case, e.g. "sundhedspolitik og
// sundhedsøkonomi". The Emneord table holds several kinds of tag; typeid 1
// is "Sagsområde", the subject areas. The others are legal index entries
// like "Miljø 1", which mean nothing to a reader, so we leave them out
// here rather than filtering afterwards.
export function fetchCaseSubjects(caseId) {
  return fetchAllPages('EmneordSag', {
    $filter: `sagid eq ${caseId} and Emneord/typeid eq 1`,
    $expand: 'Emneord',
    $select: 'Emneord/emneord',
  });
}

// The 179 "Stemme" rows of one vote: { typeid, aktørid, ... }.
// We do NOT expand Aktør here: that would download ~1.8 MB of biographies
// for every single vote. MPs are fetched once, separately (see fetchMps).
export function fetchBallots(voteId) {
  return fetchAllPages('Stemme', { $filter: `afstemningid eq ${voteId}` });
}

// "Aktør" rows (id, navn, biografi) for a list of MP ids.
// The ids go in the address, so we ask in chunks to keep it a sane length.
export async function fetchMps(ids) {
  const rows = [];
  for (let start = 0; start < ids.length; start += MP_CHUNK_SIZE) {
    const chunk = ids.slice(start, start + MP_CHUNK_SIZE);
    const filter = chunk.map((id) => `id eq ${id}`).join(' or ');
    rows.push(...await fetchAllPages('Aktør', { $filter: filter, $select: 'id,navn,biografi' }));
  }
  return rows;
}

// Small lookup tables: [{ id: 1, type: 'For' }, ...]
export function fetchBallotTypes() {
  return fetchAllPages('Stemmetype');
}
export function fetchVoteTypes() {
  return fetchAllPages('Afstemningstype');
}
