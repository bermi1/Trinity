import { describe, it, expect } from 'vitest';
import QR from 'qrcode';
import { vcard } from '../card/vcard';
import { PEOPLE, cardUrl } from '../card/people';

describe('digital business card', () => {
  const p = PEOPLE.thadeo;
  it('the QR contact saves everything needed, offline, and links to the card page', () => {
    const t = vcard('thadeo', p, { lite: true });
    ['FN:Thadeo Illenius Trazias', 'TITLE:Managing Director', 'TEL;TYPE=CELL:+255769842911', 'EMAIL:thadeo.trazias@trinitymark.co.tz', 'EMAIL:trinitymarksolutionsltd@gmail.com', 'ADR:;;26 Hekima St.;Dar es Salaam;;;Tanzania', 'URL:' + cardUrl('thadeo')]
      .forEach(l => expect(t).toContain(l));
    // Small enough to scan from a printed card.
    expect(QR.create(t, { errorCorrectionLevel: 'M' }).version).toBeLessThanOrEqual(14);
  });
  it('the downloadable contact adds the brief and the picture', () => {
    const t = vcard('thadeo', p, { photo: 'AAAA' });
    expect(t).toMatch(/^BEGIN:VCARD\r\nVERSION:3\.0\r\n/);
    expect(t).toContain('NOTE:Trinity Mark Solutions is');
    expect(t).toContain('PHOTO;ENCODING=b;TYPE=JPEG:AAAA');
    expect(t.trim().endsWith('END:VCARD')).toBe(true);
  });
});
