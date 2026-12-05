// An MP's "biografi" is one long XML string (about 10 KB). We need three
// small things from it: party short name, party name and photo address.
//
// Those three are simple tags with plain text inside, e.g.
//   <partyShortname>KF</partyShortname>
// so a small text search is enough and we avoid installing an XML library.

// Returns the text between <tag> and </tag>, or null if the tag is missing/empty.
function readTag(xml, tag) {
  const match = xml.match(new RegExp(`<${tag}>([^<]*)</${tag}>`));
  if (!match) return null;
  const text = decodeEntities(match[1]).trim();
  return text || null;
}

// XML writes a few special characters as codes ("&amp;" means "&").
// "&amp;" is decoded last so that "&amp;lt;" correctly becomes "&lt;".
function decodeEntities(text) {
  return text
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&amp;', '&');
}

export function parseBiografi(xml) {
  const text = xml || '';
  return {
    party: readTag(text, 'partyShortname') || '?',
    partyName: readTag(text, 'party') || 'Ukendt parti',
    photo: readTag(text, 'pictureMiRes'),
  };
}
