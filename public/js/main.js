// The starting point of the frontend: loads the list and switches between
// the two views (list and single vote).

import { fetchMps, fetchStatements, fetchVotes } from './api.js';
import { el, formatDate, renderMessage } from './dom.js';
import { showVote } from './voteDetail.js';
import { showMp } from './mpDetail.js';
import { showStatement } from './statementDetail.js';
import { parallax, reveal } from './reveal.js';
import { setupTopBar } from './topbar.js';
import { renderSkeletons, renderVotes } from './voteList.js';
import { matchMps, renderMps, sortMps } from './mpList.js';
import { makeVoteMatcher } from './voteSearch.js';
import { renderStatements, sortStatements } from './statementList.js';

const listView = document.querySelector('#list-view');
const detailView = document.querySelector('#detail-view');
const aboutView = document.querySelector('#about-view');
const footer = document.querySelector('.site-footer');
const intro = document.querySelector('#intro');
const topbar = document.querySelector('#topbar');
const listEl = document.querySelector('#vote-list');
const messageEl = document.querySelector('#list-message');
const statusEl = document.querySelector('#list-status');
const sourceNote = document.querySelector('#source-note');
const refreshButton = document.querySelector('#refresh-button');
const hero = document.querySelector('#hero');
const rangeEl = document.querySelector('#list-range');
const searchInput = document.querySelector('#vote-search');
const searchStatus = document.querySelector('#search-status');
const categorySelect = document.querySelector('#category-filter');
const themesSection = document.querySelector('#themes');
const themesList = document.querySelector('#themes-list');

const mpsView = document.querySelector('#mps-view');
const mpView = document.querySelector('#mp-view');
const mpsListEl = document.querySelector('#mps-list');
const mpsMessage = document.querySelector('#mps-message');
const mpsStatus = document.querySelector('#mps-status');
const mpsLead = document.querySelector('#mps-lead');
const mpsSort = document.querySelector('#mps-sort');
const mpsSearch = document.querySelector('#mps-search');
const statementsView = document.querySelector('#statements-view');
const statementView = document.querySelector('#statement-view');
const statementsListEl = document.querySelector('#statements-list');
const statementsMessage = document.querySelector('#statements-message');
const statementsStatus = document.querySelector('#statements-status');
const statementsLead = document.querySelector('#statements-lead');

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

    fillCategories();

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

// ---------- The subject menu ----------

// The categories come from Folketinget's own subject tags (see
// src/categories.js). We only offer the ones that some vote in the list
// actually belongs to, so the menu never has a dead end in it — and each
// one carries its count, the way a news site's filters do.
function fillCategories() {
  const counts = new Map();
  for (const vote of allVotes) {
    for (const name of vote.bill.categories || []) {
      counts.set(name, (counts.get(name) || 0) + 1);
    }
  }

  const chosen = categorySelect.value; // keep the choice across a refresh
  const options = [el('option', '', `Alle emner (${allVotes.length})`)];
  options[0].value = '';

  for (const [name, count] of [...counts].sort((a, b) => a[0].localeCompare(b[0], 'da'))) {
    const option = el('option', '', `${name} (${count})`);
    option.value = name;
    options.push(option);
  }

  categorySelect.replaceChildren(...options);
  categorySelect.value = chosen;
  // If the chosen category vanished with the new data, fall back to all.
  if (categorySelect.selectedIndex === -1) categorySelect.value = '';

  fillThemes(counts);
}

// The same twelve subjects as the menu, laid out on the front page where
// you meet them before the list. The menu and the grid are two ways into
// one filter, so they are built from the same counts and always agree.
function fillThemes(counts) {
  const items = [];

  for (const [name, count] of [...counts].sort((a, b) => a[0].localeCompare(b[0], 'da'))) {
    const button = el('button', 'theme');
    button.type = 'button';
    button.dataset.theme = name;
    button.append(el('span', 'theme__name', name), el('span', 'theme__count', String(count)));
    button.addEventListener('click', () => chooseTheme(name));

    const item = el('li');
    item.append(button);
    items.push(item);
  }

  themesList.replaceChildren(...items);
  markThemes();
}

// Which one is on. Said with aria-pressed as well as with colour, so the
// state is there for a screen reader too.
function markThemes() {
  for (const button of themesList.querySelectorAll('.theme')) {
    button.setAttribute('aria-pressed', String(button.dataset.theme === categorySelect.value));
  }
}

// Pressing a theme a second time clears it, the same way the subject
// buttons on a member's page work.
function chooseTheme(name) {
  categorySelect.value = categorySelect.value === name ? '' : name;
  applySearch();
  markThemes();

  // Then down to the list, which is the whole point of having pressed it.
  document.querySelector('#afstemninger').scrollIntoView({
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    block: 'start',
  });
}

// ---------- Searching the list ----------

// Draws the votes that match the search box. Called on every keystroke;
// filtering a few hundred votes takes well under a millisecond.
function applySearch() {
  if (allVotes.length === 0) return;

  const query = searchInput.value;
  const category = categorySelect.value;
  const matcher = makeVoteMatcher(query);

  // Both filters apply at once: the menu narrows to a subject, the box
  // narrows within it.
  const matches = allVotes.filter((vote) =>
    (!category || (vote.bill.categories || []).includes(category))
    && (!matcher || matcher(vote)));

  searchStatus.textContent = matcher || category
    ? `${matches.length} af ${allVotes.length} afstemninger matcher.`
    : '';

  if (matches.length === 0) {
    listEl.replaceChildren();
    const what = [
      query.trim() && `„${query.trim()}“`,
      category && `emnet ${category}`,
    ].filter(Boolean).join(' og ');
    renderMessage(messageEl, 'Ingen afstemninger matcher',
      `Ingen af de ${allVotes.length} afstemninger matcher ${what}. Prøv et andet ord, nummer eller emne.`);
  } else {
    messageEl.hidden = true;
    renderVotes(listEl, matches);
    // The fresh cards start faded out and slide up as they scroll into view.
    reveal(listEl.children);
  }
}

searchInput.addEventListener('input', applySearch);
categorySelect.addEventListener('change', () => {
  applySearch();
  markThemes();
});

// The long placeholder is cut off mid-word on a phone, so there it says
// the same thing in fewer words. matchMedia is the CSS media query asked
// from JavaScript, and it tells us when the answer changes.
const NARROW = window.matchMedia('(max-width: 560px)');

function setPlaceholder() {
  searchInput.placeholder = NARROW.matches
    ? 'Søg i lovforslag og emner'
    : 'Søg efter konkrete lovforslag, emner eller udfald';
}

NARROW.addEventListener('change', setPlaceholder);
setPlaceholder();

// ---------- The members page ----------

let allMps = [];

// Fetched the first time the page is opened, then kept. The figures only
// change when a new vote is held, and the whole page is reloaded by then.
async function loadMps() {
  if (allMps.length > 0) return;

  mpsStatus.textContent = 'Henter medlemmer…';
  try {
    const data = await fetchMps();
    allMps = data.mps;
    mpsLead.textContent = `${allMps.length} medlemmer, talt op på tværs af `
      + `${data.votes} afstemninger siden folketingsåret åbnede.`;
    drawMps();
  } catch (error) {
    mpsStatus.textContent = '';
    renderMessage(mpsMessage, 'Medlemmerne kunne ikke hentes', error.message, () => {
      mpsMessage.hidden = true;
      loadMps();
    });
  }
}

// The sort menu and the search box both end up here.
function drawMps() {
  const matches = sortMps(matchMps(allMps, mpsSearch.value), mpsSort.value);

  mpsStatus.textContent = mpsSearch.value.trim()
    ? `${matches.length} af ${allMps.length} medlemmer matcher.`
    : '';

  if (matches.length === 0) {
    mpsListEl.replaceChildren();
    renderMessage(mpsMessage, 'Ingen medlemmer matcher søgningen',
      `Ingen af de ${allMps.length} medlemmer matcher „${mpsSearch.value.trim()}“.`);
    return;
  }

  mpsMessage.hidden = true;
  renderMps(mpsListEl, matches);
}

mpsSort.addEventListener('change', drawMps);
mpsSearch.addEventListener('input', drawMps);

// ---------- The statements page ----------

let allStatements = [];

async function loadStatements() {
  if (allStatements.length > 0) return;

  statementsStatus.textContent = 'Henter udsagn…';
  try {
    const data = await fetchStatements();
    allStatements = sortStatements(data.statements);
    statementsLead.textContent = `${allStatements.length} udsagn, bygget af `
      + `${data.votes} afstemninger. ${data.contested} af dem var omstridte.`;
    statementsStatus.textContent = '';
    renderStatements(statementsListEl, allStatements);
  } catch (error) {
    statementsStatus.textContent = '';
    renderMessage(statementsMessage, 'Udsagnene kunne ikke hentes', error.message, () => {
      statementsMessage.hidden = true;
      loadStatements();
    });
  }
}

// ---------- Switching views ----------

// The part of the address after "#" decides which of the three pages we show:
//   (nothing)     → the front page and the list
//   #vote/10614   → that vote
//   #om           → the about page
// The browser's back button works for free, because changing the hash adds
// a history entry and fires the "hashchange" event.

// Which page the previous hash pointed at, so we only scroll to the top
// when we have actually moved from one page to another. #afstemninger is
// an ordinary link down the front page, so it counts as the front page.
let currentPage = null;

function pageFromHash() {
  const match = location.hash.match(/^#vote\/(\d+)$/);
  if (match) return { name: 'vote', id: Number(match[1]) };
  const mp = location.hash.match(/^#medlem\/(\d+)$/);
  if (mp) return { name: 'mp', id: Number(mp[1]) };
  if (location.hash === '#medlemmer') return { name: 'mps' };
  const statement = location.hash.match(/^#udsagn\/([a-z0-9-]+)$/);
  if (statement) return { name: 'statement', id: statement[1] };
  if (location.hash === '#udsagn') return { name: 'statements' };
  if (location.hash === '#om') return { name: 'about' };
  return { name: 'front' };
}

function showCurrentView() {
  const page = pageFromHash();
  const moved = page.name !== currentPage;

  // Exactly one of the seven is on screen at a time; the hero belongs
  // to the front page only.
  hero.hidden = page.name !== 'front';
  intro.hidden = page.name !== 'front';
  themesSection.hidden = page.name !== 'front';
  listView.hidden = page.name !== 'front';
  detailView.hidden = page.name !== 'vote';
  mpsView.hidden = page.name !== 'mps';
  mpView.hidden = page.name !== 'mp';
  statementsView.hidden = page.name !== 'statements';
  statementView.hidden = page.name !== 'statement';
  aboutView.hidden = page.name !== 'about';
  // The footer only holds a link to the about page, so it is in the way there.
  footer.hidden = page.name === 'about';

  if (page.name === 'vote') {
    showVote(page.id);
  } else if (page.name === 'mps') {
    document.title = 'Folketingsmedlemmer – Hvordan stemmer de?';
    loadMps();
  } else if (page.name === 'mp') {
    showMp(page.id);
  } else if (page.name === 'statements') {
    document.title = 'Udsagn – Hvordan stemmer de?';
    loadStatements();
  } else if (page.name === 'statement') {
    showStatement(page.id);
  } else if (page.name === 'about') {
    document.title = 'Om siden – Hvordan stemmer de?';
  } else {
    document.title = 'Hvordan stemmer de?';
  }

  // A new page starts at the top, with the keyboard on its heading.
  // Staying on the front page (clicking "AFSTEMNINGER") must not do this,
  // or we would undo the browser's own jump down to the list.
  if (moved) {
    window.scrollTo(0, 0);
    if (page.name === 'about') document.querySelector('#about-heading').focus();
    if (page.name === 'mps') document.querySelector('#mps-heading').focus();
    if (page.name === 'mp') document.querySelector('#mp-heading').focus();
    if (page.name === 'statements') document.querySelector('#statements-heading').focus();
    if (page.name === 'statement') document.querySelector('#statement-heading').focus();
    if (page.name === 'front' && currentPage !== null) {
      document.querySelector('#list-heading').focus();
    }
  }
  currentPage = page.name;
  updateTopBar();
}

// Every "SØG" link — the hero's and the top bar's — jumps to the list
// and puts the cursor in the search box.
for (const link of document.querySelectorAll('.js-search-link')) {
  link.addEventListener('click', () => {
    // A tiny delay lets the browser finish jumping before we take the
    // focus, otherwise it scrolls back to wherever the box happens to be.
    setTimeout(() => document.querySelector('#vote-search').focus(), 300);
  });
}

// ---------- Sliding from one page to the next ----------

// The browser can animate between two states of the page for us: we hand
// it a function that makes the change, it photographs the page before and
// after, and cross-fades — or, with the CSS further down, slides — from
// one photograph to the other. That is the View Transitions API.
//
// Not every browser has it yet, and some people ask for less movement, so
// in those two cases we simply make the change with no animation. The page
// is right either way; only the way it arrives differs.
const STILL = window.matchMedia('(prefers-reduced-motion: reduce)');

// Going deeper into the site (front → a vote) slides left, coming back
// slides right, the way a stack of cards would. The CSS reads this.
const DEPTH = { front: 0, about: 1, vote: 1, mps: 1, mp: 2, statements: 1, statement: 2 };

function navigate() {
  const next = pageFromHash().name;
  const goingBack = DEPTH[next] < DEPTH[currentPage ?? 'front'];
  document.documentElement.dataset.nav = goingBack ? 'back' : 'forward';

  if (STILL.matches || !document.startViewTransition) {
    showCurrentView();
    return;
  }
  // A transition can be refused — the tab is in the background, or another
  // one is already running. The page has changed regardless, so there is
  // nothing to handle; this only keeps the refusal out of the console.
  document.startViewTransition(() => showCurrentView())
    .finished.catch(() => {});
}

window.addEventListener('hashchange', navigate);

// ---------- Start ----------

const updateTopBar = setupTopBar(topbar, hero);

showCurrentView();
parallax(hero);
// The block above the list slides in too, so the front page and the list
// below it feel like one piece of movement.
reveal(document.querySelectorAll('#list-view .view-header, #list-view .search'));
loadList();
