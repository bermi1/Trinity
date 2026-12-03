// Print files for the NFC business cards: node scripts/card-print.mjs [slug]
// Card: 85.6 × 54 mm (standard NFC / CR80 PVC card), 2 mm bleed on every side, text kept 3 mm inside the edge.
// Built on the original design (MD_B.CARD.pdf): its background (navy, the pattern of marks that fades out,
// the large gold mark on the back) is used as it is, from public/card/front-bg.svg and back-bg.svg.
// Front: logo and website. Back: name, title, contacts, and the QR with the logo, which holds the contact
// (saves with no internet). The NFC chip is written separately with the card page's address (README).
import { chromium } from 'playwright';
import { readFileSync, mkdirSync, writeFileSync, unlinkSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { PEOPLE, COMPANY, cardUrl } from '../src/card/people.js';
import { qrFor } from './card-qr.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'print/cards');
mkdirSync(out, { recursive: true });
const svgFile = f => readFileSync(resolve(root, 'public/card', f), 'utf8');
const inline = (f, extra = '') => svgFile(f).replace('<svg ', '<svg ' + extra + ' ');
const W = 85.6, H = 54, B = 2;

const icon = d => `<svg viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const IC = {
  pin: icon('<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>'),
  call: icon('<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>'),
  mail: icon('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>'),
  web: icon('<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>'),
  // Contactless / NFC sign
  nfc: `<svg viewBox="0 0 24 24" fill="none" stroke="#AC9358" stroke-width="2" stroke-linecap="round"><path d="M8.5 7.5a6.5 6.5 0 0 1 0 9"/><path d="M12 5a10 10 0 0 1 0 14"/><path d="M15.5 2.5a13.5 13.5 0 0 1 0 19"/><path d="M5 10a3 3 0 0 1 0 4"/></svg>`
};

// The original artwork, inlined with its ids made unique (both sides sit in one page) and stretched over
// the bleed (the original is 85 × 55 mm).
const art = (f, tag) => svgFile(f).replace(/id="([^"]+)"/g, `id="${tag}-$1"`).replace(/url\(#([^)]+)\)/g, `url(#${tag}-$1)`)
  .replace(/xlink:href="#([^"]+)"/g, `xlink:href="#${tag}-$1"`)
  .replace(/<svg ([^>]*?)width="[^"]*" height="[^"]*"/, '<svg $1preserveAspectRatio="xMidYMid slice"');

async function make(b, slug) {
  const p = PEOPLE[slug];
  if (!p) throw new Error('No card for ' + slug);
  const C = COMPANY;
  const pg = await b.newPage({ deviceScaleFactor: 4 });
  // The same QR as print/cards/<slug>-qr.svg (logo in the middle), with a 2-step white margin: the white tile.
  const qr = await qrFor(pg, slug, { q: 2 });
  const title = slug === 'thadeo' && p.title === 'Managing Director' ? `<div class="script">${inline('title-managing-director.svg')}</div>` : `<div class="title">${p.title}</div>`;
  const html = `<!doctype html><html><head><meta charset="utf-8">
<style>
${[['Regular', 400], ['Medium', 500], ['SemiBold', 600], ['Bold', 700]].map(([n, w]) => `@font-face { font-family: Montserrat; font-weight: ${w}; src: url('file://${resolve(root, 'scripts/card-fonts/Montserrat-' + n + '.ttf')}') format('truetype'); }`).join('\n')}
@page { size: ${W + 2 * B}mm ${H + 2 * B}mm; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { background: #1A345F; }
body { font-family: Montserrat, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.page { position: relative; width: ${W + 2 * B}mm; height: ${H + 2 * B}mm; overflow: hidden; background: #1A345F; page-break-after: always; }
.art { position: absolute; inset: 0; }
.art svg { width: 100%; height: 100%; display: block; }
.in { position: absolute; left: ${B}mm; top: ${B}mm; width: ${W}mm; height: ${H}mm; }
/* front: as the original, logo centred a little above the middle, website at the foot */
/* the original sets the logo right of centre, clear of the pattern on the left */
.front .logo { position: absolute; left: 49.2mm; top: 14.4mm; width: 31.4mm; transform: translateX(-50%); }
.front .logo svg { width: 100%; height: auto; display: block; }
.front .site { position: absolute; left: 49.2mm; bottom: 3.6mm; transform: translateX(-50%); white-space: nowrap; color: #AC9358; font-size: 4.9pt; font-weight: 600; letter-spacing: .2em; }
.front .tap { position: absolute; right: 4.2mm; top: 4mm; width: 4.2mm; height: 4.2mm; opacity: .85; }
/* back: the original's text column beside the gold mark, the QR in its own column on the right */
.back .who { position: absolute; left: 21.8mm; top: 7.6mm; color: #fff; }
.back .name { font-size: 8.2pt; font-weight: 700; letter-spacing: .03em; line-height: 1.1; text-transform: uppercase; white-space: nowrap; }
.back .script { width: 32mm; margin-top: 1.3mm; }
.back .script svg { width: 100%; height: auto; display: block; }
.back .title { margin-top: 1.2mm; color: #C4AB6E; font-size: 7pt; font-weight: 500; }
.back ul { position: absolute; left: 21.8mm; top: 22.6mm; list-style: none; display: grid; gap: 1.7mm; }
.back li { display: flex; align-items: flex-start; gap: 1.6mm; font-size: 5.1pt; font-weight: 500; line-height: 1.3; color: #fff; white-space: nowrap; }
.back li svg { flex: none; width: 2.5mm; height: 2.5mm; }
.back .qr { position: absolute; right: 3mm; top: 21.8mm; width: 22.4mm; }
.back .tile { width: 22.4mm; height: 22.4mm; border-radius: 1.6mm; overflow: hidden; background: #fff; }
.back .tile svg { width: 100%; height: 100%; display: block; }
.back .cap { margin-top: 1.1mm; text-align: center; color: #C4AB6E; font-size: 4.4pt; font-weight: 600; letter-spacing: .12em; text-transform: uppercase; white-space: nowrap; }
</style></head><body>
<section class="page front"><div class="art">${art('front-bg.svg', 'f')}</div>
  <div class="in"><div class="tap">${IC.nfc}</div><div class="logo">${svgFile('logo-on-dark.svg')}</div><div class="site">${C.webLabel.toUpperCase()}</div></div></section>
<section class="page back"><div class="art">${art('back-bg.svg', 'b')}</div>
  <div class="in">
    <div class="who"><div class="name">${p.name}</div>${title}</div>
    <ul>
      <li>${IC.pin}<span>${C.street} ${C.city}</span></li>
      <li>${IC.call}<span>${p.phoneLabel}</span></li>
      <li>${IC.mail}<span>${p.email}<br>${C.email}</span></li>
      <li>${IC.web}<span>${C.webLabel}</span></li>
    </ul>
    <div class="qr"><div class="tile">${qr}</div><div class="cap">Scan to save contact</div></div>
  </div></section>
</body></html>`;
  const tmp = resolve(out, '.' + slug + '-card.html');
  writeFileSync(tmp, html);
  await pg.goto('file://' + tmp);
  await pg.evaluate(() => document.fonts.ready);
  await pg.waitForTimeout(400);
  await pg.pdf({ path: resolve(out, slug + '-card-print.pdf'), width: (W + 2 * B) + 'mm', height: (H + 2 * B) + 'mm', printBackground: true, pageRanges: '1-2' });
  // Previews at the finished size (bleed trimmed off).
  const px = mm => mm / 25.4 * 96;
  await pg.setViewportSize({ width: Math.ceil(px(W + 2 * B)), height: Math.ceil(px(H + 2 * B) * 2) });
  const pages = await pg.$$('.page');
  for (const [i, el] of pages.entries()) {
    const bx = await el.boundingBox();
    await pg.screenshot({ path: resolve(out, slug + (i ? '-back' : '-front') + '.png'), clip: { x: bx.x + px(B), y: bx.y + px(B), width: px(W), height: px(H) } });
  }
  // Contact picture saved with the contact (vcf): the full logo on the card's background. Phones show it as
  // a circle, so the logo sits well inside it.
  await pg.setViewportSize({ width: 360, height: 360 });
  await pg.setContent(`<body style="margin:0;background:#1A345F"><div style="position:relative;width:360px;height:360px;overflow:hidden">
    <div style="position:absolute;inset:0">${art('front-bg.svg', 'p').replace('<svg ', '<svg width="360" height="360" ')}</div>
    <div style="position:absolute;left:50%;top:50%;width:188px;transform:translate(-50%,-52%)">${svgFile('logo-on-dark.svg').replace('<svg ', '<svg width="188" style="display:block;height:auto" ')}</div></div></body>`);
  await pg.screenshot({ path: resolve(root, 'public/card/photo.jpg'), type: 'jpeg', quality: 80, clip: { x: 0, y: 0, width: 360, height: 360 } });
  await pg.close();
  unlinkSync(tmp);
  console.log('print/cards/' + slug + '-card-print.pdf · NFC chip URL: ' + cardUrl(slug));
}

const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const slugs = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(PEOPLE);
for (const s of slugs) await make(b, s);
await b.close();
