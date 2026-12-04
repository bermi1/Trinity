// The NFC business card (white PVC) and the paper card (original navy): node scripts/card-nfc.mjs [slug]
// Plastic prints large solid colour badly (banding, scratches, colour drift), so the card stays white: the
// original's fading pattern of marks as a light gold tint; navy only in the logo and fine type. No colour blocks.
// Front: the QR with the logo (saves the contact with or without internet), "Scan or tap", name and title.
// Back: the logo, the slogan, the website and the tap sign. Size 85.6 × 54 mm (CR80), 2 mm bleed.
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
const B = 2, NAVY = '#1A345F', GOLD = '#AC9358', GOLD2 = '#C4AB6E', TINT = '#AC9358';
const nfcIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="${GOLD}" stroke-width="2" stroke-linecap="round"><path d="M8.5 7.5a6.5 6.5 0 0 1 0 9"/><path d="M12 5a10 10 0 0 1 0 14"/><path d="M15.5 2.5a13.5 13.5 0 0 1 0 19"/><path d="M5 10a3 3 0 0 1 0 4"/></svg>`;
// The original background, turned light: white instead of navy, the pattern as a faint navy tint.
const tint = (tag, opacity) => svgFile('front-bg.svg').replace(/id="([^"]+)"/g, `id="${tag}-$1"`).replace(/url\(#([^)]+)\)/g, `url(#${tag}-$1)`)
  .replace(/xlink:href="#([^"]+)"/g, `xlink:href="#${tag}-$1"`)
  .replace(/<svg ([^>]*?)width="[^"]*" height="[^"]*"/, '<svg $1preserveAspectRatio="xMidYMid slice"')
  .replace('fill="rgb(10.198975%, 20.399475%, 37.298584%)"', 'fill="#FFFFFF"')
  .replace(/fill="rgb\(7\.843018%, 15\.293884%, 27\.842712%\)" fill-opacity="1"/, `fill="${TINT}" fill-opacity="${opacity}"`);

// The original navy background as it is, for the paper card.
const navy = tag => svgFile('front-bg.svg').replace(/id="([^"]+)"/g, `id="${tag}-$1"`).replace(/url\(#([^)]+)\)/g, `url(#${tag}-$1)`)
  .replace(/xlink:href="#([^"]+)"/g, `xlink:href="#${tag}-$1"`)
  .replace(/<svg ([^>]*?)width="[^"]*" height="[^"]*"/, '<svg $1preserveAspectRatio="xMidYMid slice"');

// paper: the printed paper card (85 × 55 mm): the original navy design, "Scan to save contact", no tap sign.
async function make(b, slug, paper = false) {
  const p = PEOPLE[slug], C = COMPANY;
  const W = paper ? 85 : 85.6, H = paper ? 55 : 54;
  const bg = tag => (paper ? navy(tag) : tint(tag, 0.32));
  const INK = paper ? '#FFFFFF' : NAVY, SUB = paper ? GOLD2 : GOLD;
  const pg = await b.newPage({ deviceScaleFactor: 4 });
  const qr = await qrFor(pg, slug, { q: 2 });
  const axis = W / 2; // centred
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
${[['Medium', 500], ['SemiBold', 600], ['Bold', 700]].map(([n, w]) => `@font-face { font-family: Montserrat; font-weight: ${w}; src: url('file://${resolve(root, 'scripts/card-fonts/Montserrat-' + n + '.ttf')}') format('truetype'); }`).join('\n')}
@page { size: ${W + 2 * B}mm ${H + 2 * B}mm; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { background: ${paper ? NAVY : '#fff'}; }
body { font-family: Montserrat, sans-serif; color: ${INK}; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.page { position: relative; width: ${W + 2 * B}mm; height: ${H + 2 * B}mm; overflow: hidden; background: ${paper ? NAVY : '#fff'}; page-break-after: always; }
.art { position: absolute; inset: 0; }
.art svg { width: 100%; height: 100%; display: block; }
.in { position: absolute; left: ${B}mm; top: ${B}mm; width: ${W}mm; height: ${H}mm; }
.col { position: absolute; left: ${axis}mm; top: 5.6mm; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; }
.tile { width: 27mm; height: 27mm; border-radius: 2.2mm; overflow: hidden; background: #fff; }
.tile svg { width: 100%; height: 100%; display: block; }
.cap { margin-top: 2mm; color: ${GOLD}; font-size: 4.8pt; font-weight: 600; letter-spacing: .24em; text-transform: uppercase; white-space: nowrap; }
.name { margin-top: 3.4mm; text-align: center; line-height: 1.6; color: ${INK}; font-size: 5.6pt; font-weight: 700; letter-spacing: .16em; text-transform: uppercase; white-space: nowrap; }
.name small { display: block; color: ${SUB}; font-size: 4.4pt; font-weight: 500; letter-spacing: .2em; }
.logo { position: absolute; left: ${axis}mm; top: 9.5mm; width: 28mm; transform: translateX(-50%); }
.logo svg { width: 100%; height: auto; display: block; }
.slogan { position: absolute; left: ${axis}mm; top: 32.2mm; width: 60mm; transform: translateX(-50%); text-align: center; color: ${INK}; font-size: 6.2pt; font-weight: 500; font-style: italic; letter-spacing: .02em; }
.slogan::after { content: ''; display: block; width: 7mm; height: .3mm; margin: 1.8mm auto 0; background: ${GOLD}; }
.site { position: absolute; left: ${axis}mm; bottom: 4.6mm; transform: translateX(-50%); white-space: nowrap; color: ${SUB}; font-size: 4.9pt; font-weight: 600; letter-spacing: .2em; }
.tap { position: absolute; right: 4.2mm; top: 4mm; width: 4mm; height: 4mm; } .tap svg { width: 100%; height: 100%; display: block; }
</style></head><body>
<section class="page"><div class="art">${bg('f')}</div><div class="in"><div class="col">
  <div class="tile">${qr}</div><div class="cap">${paper ? 'Scan to save contact' : 'Scan or tap to save contact'}</div>
  <div class="name">${p.name}<small>${p.title}</small></div>
</div></div></section>
<section class="page"><div class="art">${bg('k')}</div><div class="in">
  <div class="logo">${svgFile(paper ? 'logo-on-dark.svg' : 'logo-on-light.svg')}</div>
  <div class="slogan">${C.motto}</div>
  <div class="site">${C.webLabel.toUpperCase()}</div>${paper ? '' : `<div class="tap">${nfcIcon}</div>`}
</div></section>
</body></html>`;
  const tmp = resolve(out, `.${slug}-${paper ? 'paper' : 'nfc'}.html`);
  writeFileSync(tmp, html);
  await pg.goto('file://' + tmp);
  await pg.evaluate(() => document.fonts.ready);
  await pg.waitForTimeout(400);
  const name = `${slug}-${paper ? 'paper' : 'nfc'}`;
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
  console.log('print/cards/' + name + '-print.pdf' + (paper ? '' : ' · NFC chip URL: ' + nfcUrl(slug)));
}

const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const slugs = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(PEOPLE);
for (const s of slugs) { await make(b, s); await make(b, s, true); }
await b.close();
