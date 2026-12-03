import { describe, it, expect } from 'vitest';
import QR from 'qrcode';
import { vcard } from '../card/vcard';
import { PEOPLE, cardUrl } from '../card/people';

describe('digital business card', () => {
  const p = PEOPLE.thadeo;
  it('the QR contact saves the person and the company, offline, with the company website only', () => {
    const t = vcard('thadeo', p, { lite: true });
    ['FN:Thadeo Illenius Trazias', 'TITLE:Managing Director', 'TEL;TYPE=CELL:+255769842911', 'EMAIL:thadeo.trazias@trinitymark.co.tz', 'URL:https://www.trinitymark.co.tz', 'ADR:;;26 Hekima St.;Dar es Salaam;;;Tanzania']
      .forEach(l => expect(t).toContain(l));
    expect(t).not.toContain('vercel');
    // Small enough to scan from the 22 mm code on the card, with the logo in it.
    expect(QR.create(t, { errorCorrectionLevel: 'Q' }).version).toBeLessThanOrEqual(15);
  });
  it('the downloadable contact adds the brief and the picture', () => {
    const t = vcard('thadeo', p, { photo: 'AAAA' });
    expect(t).toMatch(/^BEGIN:VCARD\r\nVERSION:3\.0\r\n/);
    expect(t).toContain('NOTE:A creative event management and brand experience company');
    expect(t).toContain('PHOTO;ENCODING=b;TYPE=JPEG:AAAA');
    expect(t.trim().endsWith('END:VCARD')).toBe(true);
  });
});
