import { COMPANY } from './people.js';

// vCard 3.0 (works on iPhone and Android). `lite` is the version printed in the QR: everything needed to
// save the contact, no picture, so the code stays small enough to scan from a business card.
const esc = s => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\;');

export function vcard(slug, p, { lite = false, photo = '' } = {}) {
  const C = COMPANY;
  // The QR version (the same one on the card and in the stand-alone QR file): the person and the company's
  // basics, no picture and no web-app link, short enough to scan from a 22 mm code with the logo in it.
  if (lite) return ['BEGIN:VCARD', 'VERSION:3.0', 'N:' + [p.last, p.first, p.middle].map(esc).join(';'), 'FN:' + esc(p.name), 'ORG:' + esc(C.legal), 'TITLE:' + esc(p.title),
    'TEL;TYPE=CELL:' + p.phone, 'EMAIL:' + p.email, 'ADR:;;' + esc(C.street) + ';' + esc(C.city) + ';;;' + esc(C.country), 'URL:' + C.web, 'END:VCARD'].join('\n');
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
    'URL;TYPE=WORK:' + C.web,
    'NOTE:' + esc(C.about)
  ];
  if (photo) lines.push('PHOTO;ENCODING=b;TYPE=JPEG:' + photo);
  lines.push('END:VCARD');
  return lines.join('\r\n') + '\r\n';
}
