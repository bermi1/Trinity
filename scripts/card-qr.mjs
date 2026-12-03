// QR code with the Trinity mark in the middle: node scripts/card-qr.mjs [slug]
// Holds the contact itself (saves with no internet) plus the link to the digital card.
// High error correction (Q) so the logo in the middle does not stop it scanning. Print it at 20 mm or larger.
import QR from 'qrcode';
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { PEOPLE, COMPANY, cardUrl } from '../src/card/people.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'print/cards');
mkdirSync(out, { recursive: true });
const mark = readFileSync(resolve(root, 'public/card/mark.svg'), 'utf8');
const markPaths = mark.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/fill="#fff"/g, 'fill="#AC9358"');

export function qrSvg(text, { dark = '#1A345F' } = {}) {
  const m = QR.create(text, { errorCorrectionLevel: 'Q' }).modules, n = m.size, q = 3, size = n + 2 * q;
  // A clear square in the middle (about 22% wide) for the logo.
  const hole = Math.ceil(n * 0.22) | 1, h0 = (n - hole) / 2;
  const inHole = (x, y) => x >= h0 - 0.5 && x < h0 + hole + 0.5 && y >= h0 - 0.5 && y < h0 + hole + 0.5;
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m.get(y, x) && !inHole(x, y)) d += `M${x + q} ${y + q}h1v1h-1z`;
  const box = hole + 1, bx = q + h0 - 0.5, pad = box * 0.16;
  // The mark (viewBox 123.9 41.4 29.5 36) fitted inside the clear square.
  const mw = 29.5, mh = 36, s = (box - 2 * pad) / mh, mx = bx + (box - mw * s) / 2, my = bx + pad;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges">
<rect width="${size}" height="${size}" fill="#FFFFFF"/>
<path fill="${dark}" d="${d}"/>
<g shape-rendering="geometricPrecision" transform="translate(${mx} ${my}) scale(${s}) translate(-123.9 -41.4)">${markPaths}</g>
</svg>`;
}

// The contact in the QR: short enough to scan from a card, with the link to the page that has everything else.
export function qrContact(slug) {
  const p = PEOPLE[slug];
  return ['BEGIN:VCARD', 'VERSION:3.0', `N:${p.last};${p.first};${p.middle || ''}`, 'FN:' + p.name, 'ORG:' + COMPANY.legal, 'TITLE:' + p.title,
    'TEL;TYPE=CELL:' + p.phone, 'EMAIL:' + p.email, 'URL:' + cardUrl(slug), 'END:VCARD'].join('\n');
}

if (process.argv[1] && process.argv[1].endsWith('card-qr.mjs')) {
  const slugs = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(PEOPLE);
  for (const slug of slugs) {
    const svg = qrSvg(qrContact(slug));
    writeFileSync(resolve(out, slug + '-qr.svg'), svg);
    const { chromium } = await import('playwright');
    const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
    const pg = await b.newPage({ viewport: { width: 1200, height: 1200 } });
    await pg.setContent(`<body style="margin:0">${svg.replace('<svg ', '<svg width="1200" height="1200" ')}</body>`);
    await pg.screenshot({ path: resolve(out, slug + '-qr.png'), clip: { x: 0, y: 0, width: 1200, height: 1200 } });
    await b.close();
    console.log('print/cards/' + slug + '-qr.svg and .png');
  }
}
