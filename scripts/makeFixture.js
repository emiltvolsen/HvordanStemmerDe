// Builds fixtures/fake-votes.json: four made-up votes with 179 made-up MPs.
// Run it with:  npm run make-fixture
//
// The party names are real, but every MP and every bill is invented.
// The output has exactly the shape our real data will have in step 2.

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const OUTPUT = path.join(import.meta.dirname, '..', 'fixtures', 'fake-votes.json');

// [short name, full name, number of seats]. The seats add up to 179.
const PARTIES = [
  ['S', 'Socialdemokratiet', 40],
  ['SF', 'Socialistisk Folkeparti', 22],
  ['V', 'Venstre', 20],
  ['DF', 'Dansk Folkeparti', 18],
  ['LA', 'Liberal Alliance', 17],
  ['M', 'Moderaterne', 12],
  ['KF', 'Det Konservative Folkeparti', 12],
  ['EL', 'Enhedslisten', 11],
  ['DD', 'Danmarksdemokraterne', 9],
  ['RV', 'Radikale Venstre', 6],
  ['ALT', 'Alternativet', 5],
  ['BP', 'Borgernes Parti', 2],
  ['IA', 'Inuit Ataqatigiit', 1],
  ['N', 'Naleraq', 1],
  ['SP', 'Sambandsflokkurin', 1],
  ['JF', 'Javnaðarflokkurin', 1],
  ['UFG', 'Uden for folketingsgrupperne', 1],
];

const FIRST_NAMES = ['Søren', 'Åse', 'Jørgen', 'Mette', 'Lærke', 'Bjørn', 'Kirsten', 'Anders',
  'Sofie', 'Malthe', 'Ida', 'Mikkel', 'Ane', 'Frederik', 'Signe', 'Rasmus', 'Maja',
  'Emil', 'Freja', 'Oskar', 'Astrid', 'Villads'];
const LAST_NAMES = ['Østergaard', 'Kjær', 'Sørensen', 'Aagaard', 'Nørgaard', 'Bæk', 'Møller',
  'Skov', 'Lindholm', 'Grønbæk', 'Vestergård', 'Holm', 'Dalsgaard', 'Ravn', 'Thygesen', 'Højlund'];

// A tiny "seeded" random generator: it gives the same numbers on every run,
// so the fixture does not change each time you rebuild it.
let seed = 42;
function random() {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
}
function pick(list) {
  return list[Math.floor(random() * list.length)];
}

// 1. Make the 179 MPs.
const mps = [];
const usedNames = new Set();
for (const [party, partyName, seats] of PARTIES) {
  for (let i = 0; i < seats; i++) {
    let name;
    do {
      name = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
    } while (usedNames.has(name));
    usedNames.add(name);
    mps.push({ mpId: mps.length + 1, name, party, partyName, photo: null });
  }
}

// 2. Describe the votes. Parties not listed as "for" or "against" vote "neither".
const VOTE_PLANS = [
  {
    id: 9004, number: 4, date: '2026-11-12', reading: '3. behandling', type: 'Endelig vedtagelse',
    bill: {
      number: 'L 12',
      shortTitle: 'Om gratis cykelhjelme til skolebørn.',
      title: 'Forslag til lov om ændring af færdselsloven. (Gratis cykelhjelme til skolebørn). [Fiktivt eksempel]',
      resume: 'Lovforslaget giver alle børn i 0.-6. klasse ret til en gratis cykelhjelm.',
    },
    for: ['S', 'SF', 'M', 'EL', 'RV', 'ALT', 'IA', 'N', 'JF'], against: ['LA', 'DD'],
  },
  {
    id: 9003, number: 3, date: '2026-11-12', reading: '3. behandling', type: 'Endelig vedtagelse',
    bill: {
      number: 'L 9',
      shortTitle: 'Om afskaffelse af afgiften på rugbrød.',
      title: 'Forslag til lov om ændring af lov om forskellige forbrugsafgifter. (Afskaffelse af afgiften på rugbrød). [Fiktivt eksempel]',
      resume: '',
    },
    for: PARTIES.map(([party]) => party), against: [],
  },
  {
    id: 9002, number: 2, date: '2026-10-29', reading: '2. behandling', type: 'Ændringsforslag',
    bill: {
      number: 'B 7',
      shortTitle: 'Om forsøg med fire dages skoleuge.',
      title: 'Forslag til folketingsbeslutning om forsøg med fire dages skoleuge på udvalgte folkeskoler. [Fiktivt eksempel]',
      resume: 'Beslutningsforslaget pålægger regeringen at igangsætte et treårigt forsøg på 20 skoler.',
    },
    for: ['SF', 'EL', 'ALT'], against: ['S', 'V', 'DF', 'LA', 'M', 'KF', 'DD', 'BP', 'SP'],
  },
  {
    id: 9001, number: 1, date: '2026-10-08', reading: 'Behandling', type: 'Forslag til vedtagelse',
    bill: {
      number: 'V 1',
      shortTitle: 'Om statsministerens åbningsredegørelse.',
      title: 'Folketinget konstaterer, at flere færgeafgange til de små øer styrker sammenhængen i hele Danmark. [Fiktivt eksempel]',
      resume: '',
    },
    for: ['S', 'SF', 'M', 'RV', 'IA', 'JF'], against: ['V', 'DF', 'LA', 'KF', 'DD', 'BP'],
  },
];

// 3. Decide how each MP votes: about 1 in 4 is absent, most follow their
//    party, and a few "rebels" vote neither for nor against.
function voteFor(mp, plan) {
  if (random() < 0.25) return 'absent';
  if (random() < 0.03) return 'neither';
  if (plan.for.includes(mp.party)) return 'for';
  if (plan.against.includes(mp.party)) return 'against';
  return 'neither';
}

const fixture = VOTE_PLANS.map((plan) => {
  const votes = mps.map((mp) => ({ ...mp, vote: voteFor(mp, plan) }));

  const counts = { for: 0, against: 0, neither: 0, absent: 0 };
  for (const row of votes) counts[row.vote] += 1;

  return {
    id: plan.id,
    number: plan.number,
    date: plan.date,
    reading: plan.reading,
    type: plan.type,
    passed: counts.for > counts.against,
    bill: { ...plan.bill, session: '2026-27', url: null },
    counts,
    votes,
  };
});

await mkdir(path.dirname(OUTPUT), { recursive: true }); // make fixtures/ if missing
await writeFile(OUTPUT, JSON.stringify(fixture, null, 2) + '\n', 'utf8');
console.log(`Wrote ${fixture.length} votes with ${mps.length} MPs each to ${OUTPUT}`);
