// Print files for the NFC business cards: node scripts/card-print.mjs [slug]
// Card: 85.6 × 54 mm (standard NFC / CR80 PVC card), 2 mm bleed on every side, text kept 3 mm inside the edge.
// Front: logo and website. Back: name, title, contacts, and a QR that holds the whole contact (saves with
// no internet). The NFC chip is written separately with the card's web address (see print/cards/README.md).
import { chromium } from 'playwright';
import QR from 'qrcode';
import { readFileSync, mkdirSync, writeFileSync, unlinkSync } from 'fs';
import { execFileSync } from 'child_process';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { PEOPLE, COMPANY, cardUrl } from '../src/card/people.js';
import { vcard } from '../src/card/vcard.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'print/cards');
mkdirSync(out, { recursive: true });
const svgFile = f => readFileSync(resolve(root, 'public/card', f), 'utf8');
const inline = (f, extra = '') => svgFile(f).replace('<svg ', '<svg ' + extra + ' ');
const W = 85.6, H = 54, B = 2;

const icon = d => `<svg viewBox="0 0 24 24" fill="none" stroke="#AC9358" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const IC = {
  pin: icon('<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>'),
  call: icon('<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>'),
  mail: icon('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>'),
  web: icon('<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>'),
  // Contactless / NFC sign
  nfc: `<svg viewBox="0 0 24 24" fill="none" stroke="#AC9358" stroke-width="2" stroke-linecap="round"><path d="M8.5 7.5a6.5 6.5 0 0 1 0 9"/><path d="M12 5a10 10 0 0 1 0 14"/><path d="M15.5 2.5a13.5 13.5 0 0 1 0 19"/><path d="M5 10a3 3 0 0 1 0 4"/></svg>`
};

async function make(slug) {
  const p = PEOPLE[slug];
  if (!p) throw new Error('No card for ' + slug);
  const C = COMPANY;
  // The QR as solid squares (one filled shape), so every printer reproduces it exactly.
  const m = QR.create(vcard(slug, p, { lite: true }), { errorCorrectionLevel: 'M' }).modules, n = m.size;
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m.get(y, x)) d += 'M' + x + ' ' + y + 'h1v1h-1z';
  const qr = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path fill="#142847" d="${d}"/></svg>`;
  const title = slug === 'thadeo' && p.title === 'Managing Director' ? `<div class="script">${inline('title-managing-director.svg')}</div>` : `<div class="title">${p.title}</div>`;
  const html = `<!doctype html><html><head><meta charset="utf-8">
<style>
${[['Regular', 400], ['Medium', 500], ['SemiBold', 600], ['Bold', 700]].map(([n, w]) => `@font-face { font-family: Montserrat; font-weight: ${w}; src: url('file://${resolve(root, 'scripts/card-fonts/Montserrat-' + n + '.ttf')}') format('truetype'); }`).join('\n')}
@page { size: ${W + 2 * B}mm ${H + 2 * B}mm; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { background: #1A345F; }
body { font-family: Montserrat, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.page { position: relative; width: ${W + 2 * B}mm; height: ${H + 2 * B}mm; overflow: hidden; background: #1A345F; page-break-after: always; }
.pat { position: absolute; inset: 0; width: 100%; height: 100%; }
.pat svg { width: 100%; height: 100%; display: block; }
.in { position: absolute; left: ${B}mm; top: ${B}mm; width: ${W}mm; height: ${H}mm; }
/* front */
.front .logo { position: absolute; left: 50%; top: 11mm; width: 36mm; transform: translateX(-50%); }
.front .logo svg { width: 100%; height: auto; display: block; }
.front .site { position: absolute; left: 0; right: 0; bottom: 5.2mm; text-align: center; color: #AC9358; font-size: 6.2pt; font-weight: 500; letter-spacing: .22em; }
.front .tap { position: absolute; right: 5mm; top: 4.6mm; width: 5mm; height: 5mm; }
/* back */
.back .bar { position: absolute; left: 0; top: 0; bottom: 0; width: 2.4mm; background: #AC9358; }
.back .who { position: absolute; left: 7.5mm; top: 6.5mm; width: 46mm; color: #fff; }
.back .name { font-size: 8.4pt; font-weight: 700; letter-spacing: .035em; line-height: 1.15; text-transform: uppercase; }
.back .script { width: 30mm; margin-top: 1.4mm; }
.back .script svg { width: 100%; height: auto; display: block; }
.back .title { margin-top: 1.2mm; color: #C4AB6E; font-size: 7pt; font-weight: 500; }
.back .rule { width: 12mm; height: .35mm; background: #AC9358; margin: 2.6mm 0 2.4mm; }
.back ul { list-style: none; display: grid; gap: 1.45mm; }
.back li { display: flex; align-items: flex-start; gap: 1.8mm; font-size: 6.1pt; line-height: 1.25; color: #fff; }
.back li svg { flex: none; width: 2.6mm; height: 2.6mm; margin-top: .1mm; }
.back .qr { position: absolute; right: 5mm; top: 6.5mm; width: 26mm; }
.back .tile { width: 26mm; height: 26mm; padding: 1.6mm; border-radius: 2.2mm; background: #fff; }
.back .tile svg { width: 100%; height: 100%; display: block; }
.back .cap { margin-top: 1.6mm; text-align: center; color: #fff; font-size: 5pt; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; line-height: 1.3; }
.back .cap small { display: block; color: #C4AB6E; font-size: 4.6pt; font-weight: 500; letter-spacing: .02em; text-transform: none; }
.back .tapline { white-space: nowrap; display: flex; align-items: center; justify-content: center; gap: 1mm; margin-top: 1.5mm; color: #C4AB6E; font-size: 4.6pt; font-weight: 500; }
.back .tapline svg { flex: none; width: 2.8mm; height: 2.8mm; }
</style></head><body>
<section class="page front"><div class="pat">${svgFile('pattern.svg').replace('<svg ', '<svg preserveAspectRatio="xMidYMid slice" ')}</div>
  <div class="in"><div class="tap">${IC.nfc}</div><div class="logo">${svgFile('logo-on-dark.svg')}</div><div class="site">${C.webLabel.toUpperCase()}</div></div></section>
<section class="page back"><div class="pat">${svgFile('pattern.svg').replace('<svg ', '<svg preserveAspectRatio="xMidYMid slice" ')}</div>
  <div class="in">
    <div class="who"><div class="name">${p.name}</div>${title}<div class="rule"></div>
      <ul>
        <li>${IC.call}<span>${p.phoneLabel}</span></li>
        <li>${IC.mail}<span>${p.email}<br>${C.email}</span></li>
        <li>${IC.pin}<span>${C.street} ${C.city}</span></li>
        <li>${IC.web}<span>${C.webLabel}</span></li>
      </ul></div>
    <div class="qr"><div class="tile">${qr}</div>
      <div class="cap">Scan to save contact<small>works without internet</small></div>
      <div class="tapline">${IC.nfc}<span>Tap your phone for the profile</span></div></div>
  </div></section>
</body></html>`;
  const tmp = resolve(out, '.' + slug + '-card.html');
  writeFileSync(tmp, html);
  const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  const pg = await b.newPage({ deviceScaleFactor: 4 });
  await pg.goto('file://' + tmp);
  await pg.evaluate(() => document.fonts.ready);
  await pg.waitForTimeout(400);
  await pg.pdf({ path: resolve(out, slug + '-card-print.pdf'), width: (W + 2 * B) + 'mm', height: (H + 2 * B) + 'mm', printBackground: true, pageRanges: '1-2' });
  // The same card without the bleed, for people to download from the card page (/card/<slug>-card.pdf):
  // the print file with its 2 mm bleed trimmed off (needs Python with pypdf).
  try {
    execFileSync('python3', ['-c', `import sys, pypdf
r = pypdf.PdfReader(sys.argv[1]); w = pypdf.PdfWriter(); b = ${B} * 72 / 25.4
for p in r.pages:
    x0, y0, x1, y1 = [float(v) for v in p.mediabox]
    p.mediabox = p.cropbox = pypdf.generic.RectangleObject([x0 + b, y0 + b, x1 - b, y1 - b]); w.add_page(p)
w.write(sys.argv[2])`, resolve(out, slug + '-card-print.pdf'), resolve(root, 'public/card', slug + '-card.pdf')]);
  } catch (x) { console.warn('Card PDF for the page not made (pip install pypdf): ' + x.message); }
  // Previews at the finished size (bleed trimmed off), 600 dpi.
  const px = mm => mm / 25.4 * 96;
  await pg.setViewportSize({ width: Math.ceil(px(W + 2 * B)), height: Math.ceil(px(H + 2 * B) * 2) });
  const pages = await pg.$$('.page');
  for (const [i, el] of pages.entries()) {
    const bx = await el.boundingBox();
    await pg.screenshot({ path: resolve(out, slug + (i ? '-back' : '-front') + '.png'), clip: { x: bx.x + px(B), y: bx.y + px(B), width: px(W), height: px(H) } });
  }
  // Contact picture saved with the contact (vcf): the full logo on the card's pattern. Phones show it as a
  // circle, so the logo sits well inside it.
  await pg.setViewportSize({ width: 360, height: 360 });
  await pg.setContent(`<body style="margin:0;background:#1A345F"><div style="position:relative;width:360px;height:360px;overflow:hidden">
    <div style="position:absolute;inset:0">${svgFile('pattern.svg').replace('<svg ', '<svg width="360" height="360" preserveAspectRatio="xMidYMid slice" ')}</div>
    <div style="position:absolute;left:50%;top:50%;width:188px;transform:translate(-50%,-52%)">${svgFile('logo-on-dark.svg').replace('<svg ', '<svg width="188" style="display:block;height:auto" ')}</div></div></body>`);
  await pg.screenshot({ path: resolve(root, 'public/card/photo.jpg'), type: 'jpeg', quality: 80, clip: { x: 0, y: 0, width: 360, height: 360 } });
  await b.close();
  unlinkSync(tmp);
  console.log('print/cards/' + slug + '-card-print.pdf, public/card/' + slug + '-card.pdf · NFC chip URL: ' + cardUrl(slug));
}

const slugs = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(PEOPLE);
for (const s of slugs) await make(s);
