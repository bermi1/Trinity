import { COMPANY, cardUrl } from './people.js';

// vCard 3.0 (works on iPhone and Android). `lite` is the version printed in the QR: everything needed to
// save the contact, no picture, so the code stays small enough to scan from a business card.
const esc = s => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\;');

export function vcard(slug, p, { lite = false, photo = '' } = {}) {
  const C = COMPANY;
  // The QR version is kept short (fewer, bigger dots: scans easily from a small printed card).
  if (lite) return ['BEGIN:VCARD', 'VERSION:3.0', 'N:' + [p.last, p.first, p.middle].map(esc).join(';'), 'FN:' + esc(p.name), 'ORG:' + esc(C.legal), 'TITLE:' + esc(p.title),
    'TEL;TYPE=CELL:' + p.phone, 'EMAIL:' + p.email, 'EMAIL:' + C.email, 'ADR:;;' + esc(C.street) + ';' + esc(C.city) + ';;;' + esc(C.country), 'URL:' + cardUrl(slug), 'END:VCARD'].join('\n');
  const lines = [
    'BEGIN:VCARD', 'VERSION:3.0',
    'N:' + [p.last, p.first, p.middle, '', ''].map(esc).join(';'),
    'FN:' + esc(p.name),
    'ORG:' + esc(C.legal),
    'TITLE:' + esc(p.title),
    'TEL;TYPE=CELL,VOICE:' + p.phone,
    'EMAIL;TYPE=INTERNET,WORK:' + p.email,
    'EMAIL;TYPE=INTERNET:' + C.email,
    'ADR;TYPE=WORK:;;' + esc(C.street) + ';' + esc(C.city) + ';;;' + esc(C.country),
    'item1.URL:' + cardUrl(slug),
    'item1.X-ABLabel:Digital card',
    'URL;TYPE=WORK:' + C.web,
    'NOTE:' + esc(C.about)
  ];
  if (photo) lines.push('PHOTO;ENCODING=b;TYPE=JPEG:' + photo);
  lines.push('END:VCARD');
  return lines.join('\r\n') + '\r\n';
}
