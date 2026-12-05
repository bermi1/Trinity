// Minimal business cards: node scripts/card-minimal.mjs [slug]  (printed cards A/B, and the NFC card)
// Front: only the QR with the logo (saves the contact, with or without internet) on the original faded
// background, and a small "Scan to save contact". Back: the logo and the website, as the original front.
// Two versions so the client can choose: A bare, B with the name in fine type under the QR.
// Size: the original design's 85 × 55 mm, 2 mm bleed on every side.
import { chromium } from 'playwright';
import { readFileSync, mkdirSync, writeFileSync, unlinkSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { PEOPLE, COMPANY, nfcUrl } from '../src/card/people.js';
import { qrFor } from './card-qr.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'print/cards');
mkdirSync(out, { recursive: true });
const svgFile = f => readFileSync(resolve(root, 'public/card', f), 'utf8');
const B = 2;
const nfcIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="#AC9358" stroke-width="2" stroke-linecap="round"><path d="M8.5 7.5a6.5 6.5 0 0 1 0 9"/><path d="M12 5a10 10 0 0 1 0 14"/><path d="M15.5 2.5a13.5 13.5 0 0 1 0 19"/><path d="M5 10a3 3 0 0 1 0 4"/></svg>`;
const art = (f, tag) => svgFile(f).replace(/id="([^"]+)"/g, `id="${tag}-$1"`).replace(/url\(#([^)]+)\)/g, `url(#${tag}-$1)`)
  .replace(/xlink:href="#([^"]+)"/g, `xlink:href="#${tag}-$1"`)
  .replace(/<svg ([^>]*?)width="[^"]*" height="[^"]*"/, '<svg $1preserveAspectRatio="xMidYMid slice"');

// nfc: the NFC card (85.6 × 54 mm PVC), same design, plus the tap sign and "Scan or tap".
async function make(b, slug, withName, nfc = false) {
  const p = PEOPLE[slug], C = COMPANY, v = nfc ? 'nfc' : withName ? 'B' : 'A';
  const W = nfc ? 85.6 : 85, H = nfc ? 54 : 55;
  const pg = await b.newPage({ deviceScaleFactor: 4 });
  const qr = await qrFor(pg, slug, { q: 2 });
  // Everything sits on the original's axis (right of centre, clear of the pattern on the left).
  const axis = 48.8, tile = withName ? 29 : 32;
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
${[['Medium', 500], ['SemiBold', 600], ['Bold', 700]].map(([n, w]) => `@font-face { font-family: Montserrat; font-weight: ${w}; src: url('file://${resolve(root, 'scripts/card-fonts/Montserrat-' + n + '.ttf')}') format('truetype'); }`).join('\n')}
@page { size: ${W + 2 * B}mm ${H + 2 * B}mm; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { background: #1A345F; }
body { font-family: Montserrat, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.page { position: relative; width: ${W + 2 * B}mm; height: ${H + 2 * B}mm; overflow: hidden; background: #1A345F; page-break-after: always; }
.art { position: absolute; inset: 0; } .art svg { width: 100%; height: 100%; display: block; }
.in { position: absolute; left: ${B}mm; top: ${B}mm; width: ${W}mm; height: ${H}mm; }
.col { position: absolute; left: ${axis}mm; top: 0; bottom: 0; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; justify-content: center; }
.tile { width: ${tile}mm; height: ${tile}mm; border-radius: 2.2mm; overflow: hidden; background: #fff; }
.tile svg { width: 100%; height: 100%; display: block; }
.cap { margin-top: 2.2mm; color: #AC9358; font-size: 4.8pt; font-weight: 600; letter-spacing: .24em; text-transform: uppercase; white-space: nowrap; }
.name { margin-top: 1.6mm; color: #fff; font-size: 5.6pt; font-weight: 600; letter-spacing: .16em; text-transform: uppercase; white-space: nowrap; }
.name { text-align: center; line-height: 1.5; }
.name small { display: block; color: rgba(255,255,255,.62); font-size: 4.4pt; font-weight: 500; letter-spacing: .2em; }
.logo { position: absolute; left: ${axis}mm; top: 9.5mm; width: 29mm; transform: translateX(-50%); }
.tag { width: 60mm; margin: 2.6mm 0 0 -15.5mm; text-align: center; color: #AC9358; font-size: 5pt; font-weight: 600; letter-spacing: .28em; text-transform: uppercase; white-space: nowrap; }
.about { width: 52mm; margin: 2.2mm 0 0 -11.5mm; text-align: center; color: rgba(255,255,255,.78); font-size: 4.6pt; font-weight: 500; line-height: 1.5; letter-spacing: .02em; text-wrap: balance; }
.logo svg { width: 100%; height: auto; display: block; }
.tap { position: absolute; right: 4.2mm; top: 4mm; width: 4.4mm; height: 4.4mm; }
.tap svg { width: 100%; height: 100%; display: block; }
.site { position: absolute; left: ${axis}mm; bottom: 4mm; transform: translateX(-50%); white-space: nowrap; color: #AC9358; font-size: 4.9pt; font-weight: 600; letter-spacing: .2em; }
</style></head><body>
<section class="page"><div class="art">${art('front-bg.svg', 'f')}</div><div class="in"><div class="col">
  <div class="tile">${qr}</div><div class="cap">${nfc ? 'Scan or tap to save contact' : 'Scan to save contact'}</div>
  ${withName ? `<div class="name">${p.name}<small>${p.title}</small></div>` : ''}
</div></div></section>
<section class="page"><div class="art">${art('front-bg.svg', 'k')}</div><div class="in">
  ${nfc ? `<div class="tap">${nfcIcon}</div>` : ''}<div class="logo">${svgFile('logo-on-dark.svg')}<div class="tag">${C.tagline}</div><div class="about">${C.about}</div></div><div class="site">${C.webLabel.toUpperCase()}</div>
</div></section>
</body></html>`;
  const tmp = resolve(out, `.${slug}-minimal.html`);
  writeFileSync(tmp, html);
  await pg.goto('file://' + tmp);
  await pg.evaluate(() => document.fonts.ready);
  await pg.waitForTimeout(400);
  const name = nfc ? `${slug}-nfc` : `${slug}-minimal-${v}`;
  await pg.pdf({ path: resolve(out, name + '-print.pdf'), width: (W + 2 * B) + 'mm', height: (H + 2 * B) + 'mm', printBackground: true, pageRanges: '1-2' });
  const px = mm => mm / 25.4 * 96;
  await pg.setViewportSize({ width: Math.ceil(px(W + 2 * B)), height: Math.ceil(px(H + 2 * B) * 2) });
  const pages = await pg.$$('.page');
  for (const [i, el] of pages.entries()) {
    const bx = await el.boundingBox();
    await pg.screenshot({ path: resolve(out, name + (i ? '-back' : '-front') + '.png'), clip: { x: bx.x + px(B), y: bx.y + px(B), width: px(W), height: px(H) } });
  }
  await pg.close();
  unlinkSync(tmp);
  console.log('print/cards/' + name + '-print.pdf' + (nfc ? ' · NFC chip URL: ' + nfcUrl(slug) : ''));
}

const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const slugs = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(PEOPLE);
for (const s of slugs) { await make(b, s, false); await make(b, s, true); } // the NFC card: scripts/card-nfc.mjs (white, for PVC)
await b.close();
