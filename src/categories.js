// Folketinget's subject tags → the handful of categories on our site.
//
// The API gives every case one or more "Sagsområde" tags, e.g.
// "patientrettigheder og patientsikkerhed". There are 980 of them, which
// is far too fine-grained for a menu, so this file groups them.
//
// It is a lookup table, not logic: each category owns a list of fragments,
// and a tag belongs to the category if it contains one of them. That means
// "sundhedspolitik og sundhedsøkonomi", "sundheds it" and "sundhedsfremme
// og sygdomsforebyggelse" all land under Sundhed from the single fragment
// "sundhed". Add a fragment and the grouping changes; nothing else does.
//
// A bill can belong to several categories, and that is on purpose: a bill
// on the environmental penalties for polluters really is both environment
// and law, and someone browsing either should find it.
//
// Fragments are matched against the lowercased tag, so write them in
// lowercase. Keep them long enough not to catch the wrong word: "ret" on
// its own would also match "årsberetninger".

export const CATEGORIES = [
  ['Sundhed', [
    'sundhed', 'patient', 'sygdom', 'sygehus', 'hospital', 'psykiatri', 'lægemid',
    'vaccin', 'smitte', 'misbrug', 'rygning', 'apotek', 'kunstig befrugtning',
    'hiv', 'alzheimer', 'praksissektor', 'epidemi', 'fødsel og dødsfald',
    'forebyggelse', 'covid',
  ]],
  ['Social, børn og ældre', [
    'social', 'ældre', 'børn', 'dagtilbud', 'klubtilbud', 'fritidstilbud',
    'handicap', 'pension', 'efterløn', 'kontanthjælp', 'overførselsindkomst',
    'barsel', 'børnetilskud', 'udsatte', 'fattigdom', 'plejebolig', 'plejehjem',
    'frivilligt', 'værdighed', 'pårørende', 'familieret', 'tvangsanbragte',
    'ligestilling', 'ligebehandling', 'kvinder', 'køn',
  ]],
  ['Arbejdsmarked', [
    'arbejdsmarked', 'beskæftigel', 'arbejdsløs', 'dagpenge', 'jobcent',
    'jobformidling', 'arbejdsmiljø', 'arbejdsret', 'ferie', 'sygefravær',
    'aktivering', 'den danske model', 'fleksjob', 'praktik',
  ]],
  ['Økonomi og erhverv', [
    'skat', 'afgift', 'moms', 'told', 'økonomi', 'finans', 'budget', 'bank',
    'aktie', 'værdipapir', 'selskab', 'erhverv', 'konkurrence', 'forbruger',
    'virksomhed', 'handel', 'industri', 'vækst', 'inddrivelse', 'regnskab',
    'revision', 'euroen', 'monetær', 'udligning', 'satspulje', 'kursgevinst', 'udbud',
    'markedsføring', 'patent', 'turisme', 'fonds', 'lønsum', 'statistik',
  ]],
  ['Klima og energi', [
    'klima', 'energi', 'vindmøl', 'olie- og naturgas', 'fossile',
    'varmeforsyning', 'forsyningssikkerhed', 'kulbrinte', 'verdensmålene',
    'grøn trepart',
  ]],
  ['Miljø, natur og landbrug', [
    'miljø', 'natur', 'affald', 'kemikalier', 'forurening', 'genbrug',
    'drikkevand', 'vandmiljø', 'havmiljø', 'vandforsyning', 'vandsektor', 'landbrug', 'fiskeri', 'fødevare', 'dyr', 'skovbrug',
    'råstof', 'jagt', 'havbrug', 'støj', 'kvoter', 'meteorologi', 'vvm',
    'genteknologi',
  ]],
  ['Retspolitik', [
    'retlige', 'retspleje', 'retsvæsen', 'retssikkerhed', 'retsforbehold',
    'civilret', 'formueret', 'færdselsret', 'selskabsret', 'skifteret',
    'menneskerettighed', 'straf', 'politi og', 'politiet', 'domstol', 'kriminal', 'terror',
    'vold', 'menneskehandel', 'prostitution', 'sædelighed',
    'tinglysning', 'klagenævn', 'klagesag', 'klageforhold',
    'databeskyttelse', 'persondata', 'cybersikkerhed', 'ytringsfrihed',
    'folketingets ombudsmand',
    'åbenhed', 'undersøgelseskommission', 'ministeransvar', 'tortur',
    'immunitet', 'lovgivning', 'grundloven', 'demokrati', 'valg og',
    'folketingsvalg', 'parlamentsvalg', 'ep-valg', 'valgklager',
    'valgobservation', 'folkeafstemning', 'borgerforslag', 'partistøtte',
  ]],
  ['Indvandring og integration', [
    'indvandr', 'integration', 'flygtning', 'asyl', 'udlænding',
    'ophold og visum', 'visum', 'familiesammenføring', 'ægtefællesammenføring',
    'indfødsret', 'statsløse', 'udvisning', 'repatriering', 'parallelsamfund',
    'ghetto', 'islam', 'migration',
  ]],
  ['Uddannelse og forskning', [
    'uddannelse', 'skole', 'undervisning', 'universitet', 'forskning',
    'gymnasi', 'efterskole', 'højskole', 'folkeoplysning', 'studie',
    'elevrefusion', 'akademi', 'innovation',
  ]],
  ['Transport og bolig', [
    'transport', 'trafik', 'vej', 'jernbane', 'færge', 'havn', 'lufttraf',
    'motorkøretøj', 'kollektiv', 'bolig', 'byggeri', 'bygning', 'byfornyelse',
    'bypolitik', 'by- og', 'landdistrikt', 'småøer', 'bosætning', 'ejendom',
    'ekspropriation', 'fysisk planlægning', 'geodata', 'postvæsen', 'lods',
    'sø- og skibsfart', 'maritim', 'faste forbindelser', 'anlægsarbejder',
    'infrastruktur',
  ]],
  ['Kultur, medier og it', [
    'kultur', 'medie', 'museer', 'bibliotek', 'musik', 'litteratur', 'film',
    'billedkunst', 'scenekunst', 'sport og idræt', 'idræt', 'dansk sprog', 'folkekirke',
    'kirke', 'menighed', 'præst', 'biskop', 'trossamfund', 'ritual', 'arkiv',
    'techgiganter', 'telekom', 'it og tele', 'ophavsret', 'digital', 'statens it',
  ]],
  ['Udenrigs og forsvar', [
    'udenrig', 'forsvar', 'sikkerhedspolitik', 'nato', 'international',
    'udvikling', 'ulandsbistand', 'humanitær', 'traktat', 'konvention',
    'efterretning', 'veteran', 'værnepligt', 'militær', 'krig',
    'diplomati', 'ambassad', 'nordisk samarbejde', 'naboskab', 'folkeret',
    'fredsbevarende', 'pirateri', 'atomvåben', 'territorier', 'beredskab og civile', 'samfundssikkerhed',
    'krisestyring', 'hjemmeværn', 'selvstyre', 'rigsfællesskab', 'grønland',
    'færøerne', 'unionsborger', 'nærhedsprincip', 'harmonisering', 'forbehold',
  ]],
];

// Tags that say something about Folketinget's own paperwork rather than
// about the bill. They would otherwise be the commonest tag on the site.
const PAPERWORK = new Set([
  'udvalgsarbejde og -meddelelser',
  'udvalgsmeddelelser',
  'udvalgsmødereferater',
  'folketinget',
  'ledigt sagsområde',
  'administration',
  'dokumenter',
  'publikationer',
  'årsberetninger',
]);

// A few tags are too short to match on a fragment: "eu" would also be
// found inside "euroen" and "neutral". These are matched whole instead.
const EXACT = {
  'eu': 'Udenrigs og forsvar',
  'fn': 'Udenrigs og forsvar',
  'who': 'Sundhed',
  'fred': 'Udenrigs og forsvar',
  'dsb': 'Transport og bolig',
  'sfo': 'Uddannelse og forskning',
  'spil': 'Økonomi og erhverv',
};

// Danish builds words by gluing them together, which is why matching on
// fragments works so well here — "personskatter" really is about "skat".
// Now and then it glues two unrelated things, though: "arbejdsmiljø" is a
// matter for the workplace, not for the environment. These pairs are the
// exceptions, kept out of the category named.
const NOT = [
  ['Miljø, natur og landbrug', 'arbejdsmiljø'],
  // "sundhedspolitik og internationale forhold" is a health tag, but it
  // ends in the words we look for to spot foreign policy.
  ['Udenrigs og forsvar', 'sundhedspolitik'],
];

// Shown when a bill's tags fit none of the categories above.
export const OTHER = 'Andet';

// The subject tags of one case → the categories it belongs to.
// Always at least one, so every bill can be found somewhere.
export function categoriesFor(tags) {
  const found = new Set();

  for (const tag of tags) {
    const text = tag.toLowerCase().trim();
    if (PAPERWORK.has(text)) continue;

    if (EXACT[text]) found.add(EXACT[text]);

    for (const [name, fragments] of CATEGORIES) {
      if (NOT.some(([blocked, where]) => blocked === name && text.includes(where))) continue;
      if (fragments.some((fragment) => text.includes(fragment))) found.add(name);
    }
  }

  return found.size > 0 ? [...found] : [OTHER];
}
