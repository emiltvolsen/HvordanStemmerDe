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
| `GET /api/mps`        | Every member's record across the whole session (see below)      |
| `GET /api/mps/:id`    | One member, with every vote they took part in                   |
| `GET /api/statements` | The eleven statements, with each party's record on each         |
| `GET /api/statements/:id` | One statement, with every bill behind it                    |

### The seven pages

One HTML file, seven views, picked by the part of the address after `#`
(see `showCurrentView` in `public/js/main.js`):

| Address        | Page                          |
|----------------|-------------------------------|
| (nothing)      | the front page and the list   |
| `#vote/10614`  | one vote                      |
| `#medlemmer`   | the members and their records |
| `#medlem/18713`| one member's own page         |
| `#udsagn`      | the eleven statements         |
| `#udsagn/strafferammer` | one statement and its bills |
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
  categories.js         Folketinget's subject tags → the dozen subjects we show
  mpStats.js            counts every member's record across all the votes
  statements.js         the eleven statements and the bills under each (hand-written)
  statementStats.js     counts each party's record on each statement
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
    voteSearch.js       search on the list page (the box and the subject menu)
    voteDetail.js       the page for one vote
    mpList.js           the members page: one row per member
    mpDetail.js         one member's own page
    statementList.js    the list of statements
    statementDetail.js  one statement: the parties, then the bills
    reveal.js           fade-in-on-scroll + the hero's parallax
    topbar.js           the bar that slides down once you scroll past the front page
    hemicycle.js        seat geometry + SVG + keyboard/mouse handling
    tooltip.js          the card shown next to a seat
    partyBar.js         the party table
    mpSearch.js         search by MP or party
    parties.js          the left-to-right order of the parties
```

## Headlines and subjects

Two things make the list readable, and neither of them rewrites anything: every word on
the page is Folketinget's own.

**The headline is the résumé's first sentence.** Folketinget's information service writes
a plain-Danish résumé for almost every bill, and its opening sentence says what the bill
is for — "Lovforslaget har til formål at nedlægge Produktregisteret…". The official short
title says the same thing in the language of the law — "Om nedlæggelse af
Produktregisteret." The first is the one you can actually use, so it leads, and the
official title sits underneath in small grey type. 49 of the 53 votes in the current
session have a résumé; the four without fall back to the official title, as before.
The split into sentences lives in `firstSentence` in `src/normalise.js`.

**The subject menu groups Folketinget's own tags.** Every case in the API carries one or
more "Sagsområde" keywords — `Emneord` rows of `typeid` 1. There are 980 of them, far too
many for a menu, so `src/categories.js` groups them into twelve subjects. It is a lookup
table and nothing cleverer: each subject owns a list of word fragments, and a tag belongs
to the subject if it contains one. Danish glues words together, which is why fragments
work so well — "skat" finds "personskatter", "virksomhedsskat" and "beskatning af
aktier" in one go. Now and then it glues two unrelated things, so there is a short list
of exceptions at the bottom of the file ("arbejdsmiljø" is not an environment matter).

A bill can belong to several subjects, which is deliberate: a bill about penalties for
polluters really is both environment and law. Every bill in the current session lands in
at least one. To change the grouping, edit the fragments; nothing else needs touching.

The twelve are offered in two places, and both drive the same filter: a grid on the front
page, met before the list because most people arrive caring about a subject rather than
about whatever was voted on last, and the dropdown beside the search box for narrowing
once you are already in the list. `fillCategories` in `public/js/main.js` builds both
from one set of counts, so they cannot drift apart.

## The members page

The vote pages answer "who voted what on this bill". `#medlemmer` answers the other
direction: what one person's voting looks like across the whole session. `src/mpStats.js`
counts it — how often they turned up, how they split between for, against, neither and
absent, and which subject they say yes and no to most. The subjects come from the
grouping above, so changing it changes this page too.

Two things keep the figures honest, and both are deliberate:

**Members are only counted in the votes they appear in.** Someone who took their seat in
November is not marked absent for October. That is why every row shows "51 af 53" next
to the percentage: a stand-in who sat for a fortnight has a different denominator, and
without it their 100 % would sit at the top of the list meaning nothing.

**Absence is not truancy, and the page says so.** Ministers are recorded absent from the
chamber almost every time, and the parties arrange between them who stays away so the
balance of the vote is unchanged. The most-absent list is therefore mostly a list of
ministers. The page carries that warning above the figures, because a reader who misses
it will misread every number below.

The subject figures always carry their denominator too ("3 af 4"), since voting against
three of four health bills says something rather different from three of thirty tax
bills. A bill in two subjects counts under both, so the subject totals add up to more
than the number of votes — which is why they are only ever shown on their own.

Clicking a member opens their own page (`#medlem/18713`), which slides in from the right
the same way a bill does. It holds the same record in full, a table of every subject
they have voted on, and the list of bills themselves. The list opens on the votes they
actually cast, since that is the question it is there to answer; the menu above it adds
the ones they were absent from. Each bill links on to its own vote page, so you can go
from a person to a bill to how everyone else voted on it.

The subjects in that table are buttons: press one and the list below narrows to the
bills in it ("Afstemninger om Arbejdsmarked"). Press it again, or the chip beside the
menu, to clear it. The two filters stack, so you can ask for the climate bills this
person was absent from. A bill in two subjects shows under both, which is why a
filtered row can still list other subjects under its headline.

## The statements

`src/statements.js` is the one hand-written file in the project. It holds eleven
statements — "Strafferammerne skal skærpes", "Reglerne for udlændinge skal
strammes" — and under each the bills that count as evidence for it. Nothing in
it is derived from the data: both the wording and the choice of bills are
editorial, which is why every bill is printed on the statement's own page.

Two things in that file are easy to miss.

**The direction.** Each bill is `[number, direction]`. A direction of `1` means
a yes to the bill counts as agreeing with the statement; `-1` means the
opposite. It matters more than it looks: three of the four bills under
"Boligreguleringen skal beskytte lejere frem for udlejere" point the other way,
and without the sign the figures would say the reverse of the truth. Some bills
carry a third element, a note — those are the calls that could reasonably have
gone the other way, kept so you can change your mind about them later.

**Contested bills.** Most of what the Folketing votes on is not a disagreement:
of 111 votes in this session, 45 were unanimous and only 30 had at least 10 %
against. A statement built out of unanimous bills puts every party at 100 %,
which says nothing at all. So `statementStats.js` counts how many of each
statement's bills were contested, and both pages print it. Sort order on the
list page follows it: the statements that actually split the chamber come first.

The figures are per party, not per member. Members vote with their group almost
every time, so a per-member version would be 179 copies of the same dozen
answers. A party's position on a bill is whatever most of its present members
chose; a tie counts as no position.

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

To start fresh, delete the `data/` folder. If you change the shape of the data in
`normalise.js`, bump `SHAPE` in `src/realVotes.js` instead: it is part of every cache
key, so old files are ignored rather than served with fields the frontend no longer
expects.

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
