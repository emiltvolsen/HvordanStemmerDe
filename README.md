# Folketingets afstemninger

A small web app that shows how each of the 179 members of the Danish Parliament
(Folketinget) voted on each bill.

- A front page that scrolls in three layers: the chamber from above, a beige band
  introducing the project, and then the list over a close-up of the chamber.
- Every vote in the current parliamentary session as a stream of stories — date and
  result as a kicker, the bill's short title as the headline, its résumé underneath —
  searchable by bill number or words in the title.
- A page per vote with a "hemicycle" (half circle of seats) coloured and marked by vote.
- A party breakdown table, bill details with a link to ft.dk, and search by MP name or party.

The data comes from [Folketingets Åbne Data](https://oda.ft.dk/api/), the parliament's
official open API. No scraping, no API key.

## Getting started

You need [Node.js](https://nodejs.org) 20.11 or newer.

```bash
npm install
cp .env.example .env
npm run dev
```

Then open http://localhost:3000.

`npm run dev` restarts the server when you save a file. It does **not** notice changes to
`.env`; stop it with Ctrl-C and start it again after editing that file.

## Settings (`.env`)

| Variable      | Values           | Meaning                                                              |
|---------------|------------------|----------------------------------------------------------------------|
| `DATA_SOURCE` | `fake` or `real` | `fake` uses `fixtures/fake-votes.json` and works offline. `real` uses the API. |
| `PORT`        | a number         | The port the server listens on (default 3000).                       |
| `SINCE_DATE`  | `YYYY-MM-DD`     | The list shows every vote from this date onwards. Empty = the day the current session opened. |

## How it fits together

```
Browser (public/)  ──fetch──▶  Our server (server.js)  ──fetch──▶  oda.ft.dk
                                     │
                                     └── cache: memory + JSON files in data/
```

The browser only ever talks to our own server. The server fetches from the API, tidies
the data into simple JSON, and remembers it.

### Our own API

| Address               | Returns                                                         |
|-----------------------|-----------------------------------------------------------------|
| `GET /api/votes`      | `{ source, votes: [...] }` – the list, newest first, without MPs |
| `GET /api/votes/:id`  | One vote, including a `votes` array with one row per MP          |

### The three pages

One HTML file, three views, picked by the part of the address after `#`
(see `showCurrentView` in `public/js/main.js`):

| Address        | Page                          |
|----------------|-------------------------------|
| (nothing)      | the front page and the list   |
| `#vote/10614`  | one vote                      |
| `#om`          | about the site                |

Errors are always JSON: `{ "error": "..." }` with status 400, 404, 500 or 502
(502 = Folketingets API failed).

### File structure

```
server.js               Express app: the two routes + static files
src/
  votesService.js       picks the fake or the real source
  realVotes.js          real source: fetch + tidy + remember
  ftApi.js              the only file that talks to oda.ft.dk
  biografi.js           pulls party + photo out of an MP's "biografi" XML
  normalise.js          API shapes → our simple JSON (also builds the ft.dk link)
  cache.js              memory + JSON-file cache
scripts/makeFixture.js  generates the fake data (npm run make-fixture)
fixtures/               the fake data
data/                   the disk cache (created automatically, git-ignored)
public/
  index.html
  css/styles.css
  js/
    main.js             start-up + switching between list and vote
    api.js              fetch from our own server
    dom.js              small shared helpers
    voteList.js         the list of votes
    voteSearch.js       search on the list page
    voteDetail.js       the page for one vote
    reveal.js           fade-in-on-scroll + the hero's parallax
    topbar.js           the bar that slides down once you scroll past the front page
    hemicycle.js        seat geometry + SVG + keyboard/mouse handling
    tooltip.js          the card shown next to a seat
    partyBar.js         the party table
    mpSearch.js         search by MP or party
    parties.js          the left-to-right order of the parties
```

## What the list shows

Every vote held since the current parliamentary session opened (6 October 2026 for the
2026-27 session). The starting date comes from the API's `Periode` table, so it moves on
by itself when a new session opens; `SINCE_DATE` in `.env` overrides it.

Some votes are missing, and that is the API's doing, not ours: the session's vote numbers
jump (1, 3, 8, 9, 10, 17, 18 are absent for 2026-27). Procedural votes such as the
election of the Speaker ("Om indstillingen (valg af formand)") are not published in
Folketingets Åbne Data, because they are not attached to a case.

## The cache

- The **list** of votes is refreshed at most every 30 minutes.
- Which session we are in (and so the list's starting date) is looked up once a day.
- A **single vote** is kept for good, because a finished vote does not change.
- **MPs** are kept in `data/mps.json`, so each person is only looked up once.
- If the API is down, the last saved copy is served instead.

To start fresh, delete the `data/` folder. Do this too if you change the shape of the
data in `normalise.js`, otherwise old saved votes keep the old shape.

## Type

Headings are set in Georgia, everything else in the system's own sans-serif
(`--font-serif` and `--font-sans` at the top of `public/css/styles.css`). Both are
already on the reader's machine, so there are no font files to download and no
flash of unstyled text.

The Financial Times' own faces, Financier Display and Metric, are licensed to the FT
and cannot be used here. Georgia is the closest thing that needs no licence: it was
drawn for screens, and its large x-height holds up at small sizes.

## Accessibility

- A vote is never shown by colour alone: seats also carry a mark (check, cross, dash,
  empty ring), and every number is available as text.
- The hemicycle is one Tab stop; the arrow keys move from seat to seat, Escape hides the
  tooltip.
- Every seat has a text label for screen readers, e.g. "Mona Juul, KF: Fravær".
- Loading, errors and search results are announced through `role="status"` regions.
- Light and dark mode, and animations (the fade-in on scroll, the hero's parallax and the
  slide from one page to the next) are switched off for people who ask for reduced motion.

## Known limitations

- **The close-up photo behind the list** (`public/img/folketingssalen-naer.jpg`) is by
  Christoffer Reggild and credited on the about page. The site is public, so make sure
  there is permission to use it, not only a credit. It is also only 515px wide, which the
  blur hides; a larger copy would be better.
- **The Folketinget banner behind a single vote's page**
  (`public/img/folketinget-banner.jpg`) is the parliament's own emblem, with the national
  coat of arms in it. The about page says plainly that the site is not Folketinget's, but
  a public site carrying a state emblem can still be read as official. Worth a second
  thought, and a different backdrop if there is any doubt.
- **No MP photos.** ft.dk does not allow its photos to be shown on other websites, so the
  tooltip shows the MP's initials. The photo address is still in the data; `SHOW_PHOTOS`
  in `public/js/tooltip.js` turns the attempt back on.
- **The ft.dk links are built from a pattern** (`/samling/{session}/lovforslag/L36B/index.htm`),
  checked by hand for L, B and V cases. Other kinds of cases get no link. The pattern
  lives in `billUrl` in `src/normalise.js`.
- **Party is the MP's current party.** If someone changed party, older votes show the new one.
- **The party order** in `public/js/parties.js` is a rough left-to-right judgement. Reorder it freely.
- On a phone the seats are small; use the search to find a specific MP.

## Ideas for next steps

- A page per MP: how did one person vote across all votes?
- Filter the list by session, or by passed/rejected.
- A "load more" button for votes older than the newest 30.
