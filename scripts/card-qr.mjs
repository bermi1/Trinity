// QR code with the full Trinity logo woven into the middle: node scripts/card-qr.mjs [slug]
// Holds the contact itself (saves with no internet) plus the link to the digital card.
// Highest error correction (H) so the logo in the middle does not stop it scanning. Print it at 22 mm or larger.
import QR from 'qrcode';
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { PEOPLE, COMPANY, cardUrl } from '../src/card/people.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'print/cards');
mkdirSync(out, { recursive: true });
const LOGO = Number(process.env.QR_LOGO) || 0.40; // logo width as a share of the code
const logo = readFileSync(resolve(root, 'public/card/logo-on-light.svg'), 'utf8');
const logoPaths = logo.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');

// Full logo in the middle (mark + "trinity · MARK SOLUTIONS") woven into the code: no box around it, the
// dots stop one step from the logo's own outline so the pattern flows around it. Soft rounded dots and
// corner squares in the brand colours. Error correction H (30%), so the cleared middle still reads.
// `shape(n, box)` returns, for each row of the code, the [from, to] columns the logo covers (see logoShape).
export function qrSvg(text, { dark = '#1A345F', gold = '#8F7841', shape } = {}) {
  const m = QR.create(text, { errorCorrectionLevel: 'H' }).modules, n = m.size, q = 4, size = n + 2 * q;
  // Logo about 40% of the code wide, in proportion to the logo (89.6 × 63.3), centred.
  const lw = 89.6, lh = 63.3, w = n * LOGO, h = w * lh / lw, bx = (n - w) / 2, by = (n - h) / 2;
  const rows = shape ? shape(n, { x: bx, y: by, w, h }) : {};
  const gap = 1; // one empty step between the logo and the dots
  const cleared = (x, y) => {
    for (let dy = -gap; dy <= gap; dy++) { const r = rows[y + dy]; if (r && x >= r[0] - gap && x <= r[1] + gap) return true; }
    return false;
  };
  const finder = (x, y) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
  let d = '';
  const r = 0.3, s = 1, o = 0; // full step, softly rounded corners
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m.get(y, x) && !finder(x, y) && !cleared(x, y)) {
    const X = x + q + o, Y = y + q + o;
    d += `M${(X + r).toFixed(2)} ${Y.toFixed(2)}h${(s - 2 * r).toFixed(2)}a${r} ${r} 0 0 1 ${r} ${r}v${(s - 2 * r).toFixed(2)}a${r} ${r} 0 0 1 -${r} ${r}h-${(s - 2 * r).toFixed(2)}a${r} ${r} 0 0 1 -${r} -${r}v-${(s - 2 * r).toFixed(2)}a${r} ${r} 0 0 1 ${r} -${r}z`;
  }
  // Corner squares: navy rounded frame, gold centre. A deeper gold than the logo's: the brand gold (#AC9358)
  // is too light for phones to read as ink at small sizes, this one scans down to 200 px.
  const eye = (x, y) => `<rect x="${x + 0.5}" y="${y + 0.5}" width="6" height="6" rx="1.8" fill="none" stroke="${dark}" stroke-width="1"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx="0.9" fill="${gold}"/>`;
  const eyes = [[q, q], [q + n - 7, q], [q, q + n - 7]].map(([x, y]) => eye(x, y)).join('');
  const sc = w / lw;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">
<rect width="${size}" height="${size}" fill="#FFFFFF"/>
<path fill="${dark}" d="${d}"/>
${eyes}
<g transform="translate(${q + bx} ${q + by}) scale(${sc}) translate(-93.8 -41.3)">${logoPaths}</g>
</svg>`;
}

// Where the logo sits on the code grid: draws the logo in a browser and, for each row of steps, notes the
// first and last column with ink in it. Returns a function for qrSvg's `shape`.
export async function logoShape(page) {
  const px = 12; // pixels per step
  return async (n, box) => page.evaluate(async ({ n, box, px, svg }) => {
    const c = document.createElement('canvas'); c.width = c.height = n * px;
    const g = c.getContext('2d'), img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await img.decode();
    g.drawImage(img, box.x * px, box.y * px, box.w * px, box.h * px);
    const a = g.getImageData(0, 0, n * px, n * px).data, rows = {};
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let ink = false;
      for (let yy = y * px; yy < (y + 1) * px && !ink; yy += 2) for (let xx = x * px; xx < (x + 1) * px; xx += 2) if (a[(yy * n * px + xx) * 4 + 3] > 40) { ink = true; break; }
      if (ink) rows[y] = rows[y] ? [Math.min(rows[y][0], x), Math.max(rows[y][1], x)] : [x, x];
    }
    return rows;
  }, { n, box, px, svg: logo });
}

// The contact in the QR: short enough to scan from a card, with the link to the page that has everything else.
export function qrContact(slug) {
  const p = PEOPLE[slug];
  return ['BEGIN:VCARD', 'VERSION:3.0', `N:${p.last};${p.first};${p.middle || ''}`, 'FN:' + p.name, 'ORG:' + COMPANY.legal, 'TITLE:' + p.title,
    'TEL;TYPE=CELL:' + p.phone, 'EMAIL:' + p.email, 'URL:' + COMPANY.web, 'URL:' + cardUrl(slug), 'END:VCARD'].join('\n');
}

if (process.argv[1] && process.argv[1].endsWith('card-qr.mjs')) {
  const slugs = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(PEOPLE);
  const { chromium } = await import('playwright');
  const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  const pg = await b.newPage({ viewport: { width: 1200, height: 1200 } });
  const measure = await logoShape(pg);
  for (const slug of slugs) {
    const text = qrContact(slug), n = QR.create(text, { errorCorrectionLevel: 'H' }).modules.size;
    const w = n * LOGO, h = w * 63.3 / 89.6, rows = await measure(n, { x: (n - w) / 2, y: (n - h) / 2, w, h });
    const svg = qrSvg(text, { shape: () => rows });
    writeFileSync(resolve(out, slug + '-qr.svg'), svg);
    await pg.setContent(`<body style="margin:0">${svg.replace('<svg ', '<svg width="1200" height="1200" ')}</body>`);
    await pg.screenshot({ path: resolve(out, slug + '-qr.png'), clip: { x: 0, y: 0, width: 1200, height: 1200 } });
    console.log('print/cards/' + slug + '-qr.svg and .png');
  }
  await b.close();
}
