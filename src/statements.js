// The eleven statements, and the bills that count as evidence for each.
//
// This is the one hand-written file in the project. Nothing here is
// derived from the data: the wording is editorial, and so is the choice
// of which bills sit under which statement. That is the point — it means
// a reader can disagree with the selection, because the selection is
// printed on the method page in full.
//
// HOW TO CHANGE IT
//
// The wording is a working title. Rewrite it. Shorter is better, and it
// should be something a person can agree or disagree with without
// knowing anything about parliamentary procedure.
//
// Each bill is [number, direction] and sometimes a third note.
//   direction  1  a yes to the bill means agreeing with the statement
//   direction -1  a yes to the bill means the opposite
//
// The direction matters more than it looks. "Lejere skal stilles bedre"
// has four bills under it and three of them point the other way, so
// without the sign the figures would say the reverse of the truth.
//
// The note is for the calls that could reasonably go the other way. It
// is not shown on the site; it is here so that you, in two months, can
// see which judgements were shaky and change your mind about them.

export const STATEMENTS = [
  {
    id: 'strafferammer',
    title: 'Strafferammerne skal skærpes',
    bills: [
      ['L 19', 1],
      ['L 69', 1],
      ['L 29 A', 1],
      ['L 85', 1],
      ['L 89', 1],
      ['L 10', 1],
      ['L 15', 1],
      ['L 26', 1],
    ],
  },
  {
    id: 'ydelser',
    title: 'Ydelser og tilskud til udsatte skal udvides',
    bills: [
      ['L 98', 1],
      ['L 84', 1],
      ['L 64', 1],
      ['L 101', 1],
      ['L 56', 1],
      ['L 58', 1],
      ['L 66', 1],
    ],
  },
  {
    id: 'groen-omstilling',
    title: 'Den grønne omstilling skal gå hurtigere',
    bills: [
      ['L 12', 1],
      ['L 13', 1],
      ['L 80', 1],
      ['L 22', 1],
      ['L 92', -1, 'forlænger en overgangsperiode — kan læses begge veje'],
      ['L 93', -1, 'loft over kommunernes omkostninger; usikker retning'],
    ],
  },
  {
    id: 'udlaendinge',
    title: 'Reglerne for udlændinge skal strammes',
    bills: [
      ['L 43', 1],
      ['L 44', 1],
      ['L 29 A', 1],
      ['L 29 B', 1],
      ['B 15', 1],
    ],
  },
  {
    id: 'boernefamilier',
    title: 'Børnefamilier skal have bedre vilkår',
    bills: [
      ['L 35', 1],
      ['L 59', 1],
      ['L 65', 1],
      ['L 57', 1],
      ['L 45', 1, 'udvider skolens adgang til fysisk indgriben — ikke entydigt et gode'],
    ],
  },
  {
    id: 'uddannelse',
    title: 'Der skal investeres mere i uddannelse',
    bills: [
      ['L 5', 1],
      ['L 46', 1],
      ['L 4', 1],
      ['L 47', 1, 'en justering af bidragssatser; retningen er ikke klar'],
      ['L 88', 1, 'en ekstra eksamen er ikke det samme som flere penge'],
    ],
  },
  {
    id: 'overvaagning',
    title: 'Myndighederne skal have adgang til flere oplysninger om borgerne',
    bills: [
      ['L 72 B', 1],
      ['L 97', 1],
      ['L 31 A', 1, 'ændrer reglerne om passagerlister — kan både være udvidelse og stramning'],
      ['L 3', 1, 'AI-loven regulerer teknologien, ikke myndighedernes adgang'],
    ],
  },
  {
    id: 'forsvar',
    title: 'Forsvaret og efterretningstjenesterne skal have flere beføjelser',
    bills: [
      ['L 71', 1],
      ['L 95', 1],
      ['L 72 A', -1, 'styrket tilsyn er en kontrol af magten, ikke mere magt'],
      ['L 72 B', 1],
    ],
  },
  {
    id: 'beskaeftigelse',
    title: 'Ledige skal mødes med flere krav og sanktioner',
    bills: [
      ['L 61', 1],
      ['L 62', 1],
      ['L 63', 1, 'kaldes et "værdigt" sanktionssystem; kan være en lempelse'],
      ['L 55', 1, 'pligten ligger hos kommunen, ikke hos den ledige'],
    ],
  },
  {
    id: 'bolig',
    title: 'Boligreguleringen skal beskytte lejere frem for udlejere',
    bills: [
      ['L 86', 1],
      ['L 34', -1, 'gør det lettere for udlejer at sende bebyrdende beskeder digitalt'],
      ['L 85', -1],
      ['L 77', -1],
    ],
  },
  {
    id: 'forebyggelse',
    title: 'Staten skal regulere sundhedsskadelig adfærd med forbud og aldersgrænser',
    bills: [
      ['L 52 A', 1],
      ['L 52 B', 1],
      ['L 48', 1],
      ['B 5', 1, 'en momsfritagelse for motion er en gulerod, ikke et forbud'],
    ],
  },
];

// The statement with this id, or undefined.
export function statementById(id) {
  return STATEMENTS.find((statement) => statement.id === id);
}

// Every bill number named above, so the rest of the code can check that
// each one actually turns up in the votes. A typo here would otherwise
// show up as a statement that is quietly missing its evidence.
export function allBillNumbers() {
  return new Set(STATEMENTS.flatMap((s) => s.bills.map(([number]) => number)));
}
