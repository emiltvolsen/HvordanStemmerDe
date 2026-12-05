// The order parties sit in our hemicycle, from left to right.
//
// This is a rough left-to-right political ordering and partly a judgement
// call (especially for the four North Atlantic seats). Reorder the list
// however you like: the hemicycle and the party bar both follow it.
export const PARTY_ORDER = [
  'EL',  // Enhedslisten
  'ALT', // Alternativet
  'SF',  // Socialistisk Folkeparti
  'IA',  // Inuit Ataqatigiit (Greenland)
  'JF',  // Javnaðarflokkurin (Faroe Islands)
  'S',   // Socialdemokratiet
  'RV',  // Radikale Venstre
  'M',   // Moderaterne
  'N',   // Naleraq (Greenland)
  'SP',  // Sambandsflokkurin (Faroe Islands)
  'KF',  // Det Konservative Folkeparti
  'V',   // Venstre
  'LA',  // Liberal Alliance
  'DD',  // Danmarksdemokraterne
  'DF',  // Dansk Folkeparti
  'BP',  // Borgernes Parti
  'UFG', // Uden for folketingsgrupperne
];

// A party's position in the list. Parties we do not know go last.
export function partyRank(party) {
  const index = PARTY_ORDER.indexOf(party);
  return index === -1 ? PARTY_ORDER.length : index;
}
