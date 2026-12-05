// The starting point of the frontend: loads the list and switches between
// the two views (list and single vote).

import { fetchVotes } from './api.js';
import { formatDate, renderMessage } from './dom.js';
import { showVote } from './voteDetail.js';
import { renderSkeletons, renderVotes } from './voteList.js';
import { makeVoteMatcher } from './voteSearch.js';

const listView = document.querySelector('#list-view');
const detailView = document.querySelector('#detail-view');
const listEl = document.querySelector('#vote-list');
const messageEl = document.querySelector('#list-message');
const statusEl = document.querySelector('#list-status');
const sourceNote = document.querySelector('#source-note');
const refreshButton = document.querySelector('#refresh-button');
const hero = document.querySelector('#hero');
const rangeEl = document.querySelector('#list-range');
const searchInput = document.querySelector('#vote-search');
const searchStatus = document.querySelector('#search-status');

// Every vote the backend sent, kept here so searching does not refetch.
let allVotes = [];

// ---------- The list ----------

async function loadList() {
  // 1. Loading state: skeletons on screen, a status text for screen readers.
  messageEl.hidden = true;
  refreshButton.disabled = true;
  listEl.setAttribute('aria-busy', 'true');
  statusEl.textContent = 'Indlæser afstemninger…';
  renderSkeletons(listEl);

  try {
    const data = await fetchVotes();
    sourceNote.hidden = data.source !== 'fake';
    allVotes = data.votes;

    // "Alle 35 afstemninger siden 6. oktober 2026."
    rangeEl.textContent = data.since
      ? `Alle ${allVotes.length} afstemninger siden ${formatDate(data.since)}.`
      : '';

    if (allVotes.length === 0) {
      // 2a. Empty state.
      listEl.replaceChildren();
      renderMessage(messageEl, 'Ingen afstemninger fundet', 'Der er ingen afstemninger at vise lige nu.');
      statusEl.textContent = 'Ingen afstemninger fundet.';
    } else {
      // 2b. Normal state: draw whatever the search box allows through.
      applySearch();
      statusEl.textContent = `${allVotes.length} afstemninger indlæst.`;
    }
  } catch (error) {
    // 2c. Error state.
    allVotes = [];
    rangeEl.textContent = '';
    listEl.replaceChildren();
    renderMessage(messageEl, 'Afstemningerne kunne ikke hentes', error.message, loadList);
    statusEl.textContent = 'Afstemningerne kunne ikke hentes.';
  } finally {
    // Runs after success and after failure alike.
    listEl.removeAttribute('aria-busy');
    refreshButton.disabled = false;
  }
}

refreshButton.addEventListener('click', loadList);

// ---------- Searching the list ----------

// Draws the votes that match the search box. Called on every keystroke;
// filtering a few hundred votes takes well under a millisecond.
function applySearch() {
  if (allVotes.length === 0) return;

  const query = searchInput.value;
  const matcher = makeVoteMatcher(query);
  const matches = matcher ? allVotes.filter(matcher) : allVotes;

  searchStatus.textContent = matcher
    ? `${matches.length} af ${allVotes.length} afstemninger matcher.`
    : '';

  if (matches.length === 0) {
    listEl.replaceChildren();
    renderMessage(messageEl, 'Ingen afstemninger matcher søgningen',
      `Ingen af de ${allVotes.length} afstemninger matcher „${query.trim()}“. Prøv et andet ord eller nummer.`);
  } else {
    messageEl.hidden = true;
    renderVotes(listEl, matches);
  }
}

searchInput.addEventListener('input', applySearch);

// ---------- Switching views ----------

// The part of the address after "#" decides what we show:
//   (nothing)     → the list
//   #vote/10614   → that vote
// The browser's back button works for free, because changing the hash adds
// a history entry and fires the "hashchange" event.
let cameFromVote = false;

function showCurrentView() {
  const match = location.hash.match(/^#vote\/(\d+)$/);
  const onVote = Boolean(match);

  listView.hidden = onVote;
  detailView.hidden = !onVote;
  hero.hidden = onVote; // the front-page photo belongs to the list only

  if (onVote) {
    showVote(Number(match[1]));
    window.scrollTo(0, 0);
  } else {
    document.title = 'Hvordan stemmer de?';
    // Coming back from a vote: back to the top, focus on the list heading.
    // Other hashes (#afstemninger, #om) are ordinary links on this page, so
    // we leave the scrolling to the browser.
    if (cameFromVote) {
      window.scrollTo(0, 0);
      document.querySelector('#list-heading').focus();
    }
  }
  cameFromVote = onVote;
}

// The "SØG" link jumps to the list and puts the cursor in the search box.
document.querySelector('#search-link').addEventListener('click', () => {
  // A tiny delay lets the browser finish jumping before we take the focus,
  // otherwise it scrolls back to wherever the box happens to be.
  setTimeout(() => document.querySelector('#vote-search').focus(), 300);
});

window.addEventListener('hashchange', showCurrentView);

showCurrentView();
loadList();
