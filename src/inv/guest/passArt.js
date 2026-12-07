// The guest's pass as an image (1080×1600), drawn in the browser so it can be kept in the phone's gallery
// and shown at the door without a connection; the same images make the PDF. Loaded only when the guest saves,
// so the page itself stays light on 3G.
import QRCode from 'qrcode';
import { passQr } from '../api';
import { ART } from '../brand';
import { QR_BOX, ARCH_SCALE } from './passArt.geo';
import { daysText, guestName, roleLine, codeGroups, placeLines, slug } from './format';

const W = 1080, H = 2260, M = 40; // canvas and the margin around the card
const FOREST = '#0E3B22', GREEN = '#14843C', DEEP = '#0B4F24', INK = '#13261A', MUTED = '#5C6B60', CREAM = '#FFF8EC', GOLD = '#E3C46A';
const DISPLAY = "Fredoka, Montserrat, 'Segoe UI', Arial, sans-serif", BODY = "Montserrat, 'Segoe UI', Arial, sans-serif";
const font = (w, px, fam = BODY) => `${w} ${px}px ${fam}`;


const load = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
// Draws an image filling the box, cropped like CSS background-size: cover (fx/fy: which part to keep).
function cover(c, img, x, y, w, h, fx = 0.5, fy = 0.5) {
  const s = Math.max(w / img.width, h / img.height), sw = w / s, sh = h / s;
  c.drawImage(img, (img.width - sw) * fx, (img.height - sh) * fy, sw, sh, x, y, w, h);
}
function wrap(c, text, max) {
  const out = []; let cur = '';
  String(text || '').split(/\s+/).filter(Boolean).forEach(w => { const t = cur ? cur + ' ' + w : w; if (c.measureText(t).width > max && cur) { out.push(cur); cur = w; } else cur = t; });
  if (cur) out.push(cur);
  return out;
}
function fit(c, text, weight, px, min, max, fam) { let s = px; c.font = font(weight, s, fam); while (c.measureText(text).width > max && s > min) { s -= 2; c.font = font(weight, s, fam); } return s; }
function spaced(c, text, x, y, spacing) { c.letterSpacing = spacing + 'px'; c.fillText(text, x, y); c.letterSpacing = '0px'; }

// A wooden plank, like the sign: warm gradient, grain lines and two nails.
function plank(c, x, y, w, h, wood) {
  if (wood) { // real wood, cut from the CRDB NI MIMI sign
    cover(c, wood, x, y, w, h); const d = c.createLinearGradient(0, y, 0, y + h); d.addColorStop(0, 'rgba(0,0,0,.1)'); d.addColorStop(1, 'rgba(0,0,0,.3)'); c.fillStyle = d; c.fillRect(x, y, w, h);
    c.fillStyle = 'rgba(255,255,255,.15)'; c.fillRect(x, y, w, 2); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x, y + h - 3, w, 3); return;
  }
  const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#94613A'); g.addColorStop(0.55, '#7A4E2D'); g.addColorStop(1, '#4A2E19');
  c.fillStyle = g; c.fillRect(x, y, w, h);
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const yy = y + 6 + i * (h / 14), a = 3 + (i * 7) % 5;
    c.strokeStyle = i % 3 ? 'rgba(40,20,6,.16)' : 'rgba(255,230,200,.08)';
    c.beginPath(); for (let xx = x; xx <= x + w; xx += 24) c.lineTo(xx, yy + Math.sin((xx + i * 53) / 70) * a); c.stroke();
  }
  c.restore();
  c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x, y, w, 2); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(x, y + h - 3, w, 3);
  [x + 34, x + w - 34].forEach(nx => { const r = c.createRadialGradient(nx - 3, y + h / 2 - 3, 1, nx, y + h / 2, 9); r.addColorStop(0, '#E6E1D8'); r.addColorStop(1, '#5A544C'); c.fillStyle = r; c.beginPath(); c.arc(nx, y + h / 2, 9, 0, Math.PI * 2); c.fill(); });
}

// The QR drawn module by module (sharp at any size), dark green on white with the standard 4-module quiet zone.
function qr(c, text, x, y, size) {
  const q = QRCode.create(text, { errorCorrectionLevel: 'Q' }), n = q.modules.size, cell = Math.floor(size / (n + 8)), real = cell * (n + 8), ox = x + (size - real) / 2, oy = y + (size - real) / 2;
  c.fillStyle = '#fff'; rr(c, ox, oy, real, real, 18); c.fill();
  c.strokeStyle = 'rgba(14,59,34,.14)'; c.lineWidth = 2; c.stroke();
  c.fillStyle = FOREST;
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.modules.data[r * n + k]) c.fillRect(ox + (k + 4) * cell, oy + (r + 4) * cell, cell, cell);
  return real;
}

export async function drawPass({ event, guest, pass, code }) {
  try { await Promise.all([document.fonts.load(font(600, 60, 'Fredoka')), document.fonts.load(font(700, 28, 'Montserrat')), document.fonts.load(font(500, 28, 'Montserrat'))]); } catch (e) { /* system fonts then */ }
  const [hero, sign, pattern, logo, arch, forest, wood] = await Promise.all([load(ART.heroSm), load(ART.sign), load(ART.pattern), load('/brand/trinity-logo-full.png'), load('/inv/crdb/arch.webp'), load('/inv/crdb/forest.webp'), load('/inv/crdb/wood.webp')]);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  const green = () => { if (pattern) cover(c, pattern, 0, 0, W, H); else { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#3DAE49'); g.addColorStop(1, DEEP); c.fillStyle = g; c.fillRect(0, 0, W, H); } };

  // Green CRDB pattern around a cream card with a soft shadow.
  green();
  const cx = M, cy = M, cw = W - 2 * M, ch = H - 2 * M - 24;
  c.save(); c.shadowColor = 'rgba(0,30,10,.45)'; c.shadowBlur = 40; c.shadowOffsetY = 14; rr(c, cx, cy, cw, ch, 36); c.fillStyle = '#fff'; c.fill(); c.restore();
  c.save(); rr(c, cx, cy, cw, ch, 36); c.clip();
  green(); c.fillStyle = 'rgba(250,246,236,.94)'; c.fillRect(cx, cy, cw, ch); // cream with a faint CRDB pattern

  // Savanna photo with the sign hanging from the top edge.
  const hh = 360;
  if (hero) cover(c, hero, cx, cy, cw, hh, 0.62, 0.7); else { c.fillStyle = '#E9DFC8'; c.fillRect(cx, cy, cw, hh); }
  const g = c.createLinearGradient(0, cy, 0, cy + hh); g.addColorStop(0, 'rgba(255,255,255,.7)'); g.addColorStop(0.5, 'rgba(255,255,255,.15)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(cx, cy, cw, hh);
  if (sign) { const sw = 570, sh = sw * sign.height / sign.width; c.save(); c.shadowColor = 'rgba(30,18,8,.35)'; c.shadowBlur = 24; c.shadowOffsetY = 12; c.drawImage(sign, (W - sw) / 2, cy - 4, sw, sh); c.restore(); }

  // The plank with the pass name.
  const py = cy + hh, ph = 122;
  plank(c, cx, py, cw, ph, wood);
  c.textAlign = 'center'; c.fillStyle = GOLD; c.font = font(700, 20); spaced(c, 'PASS  ·  PASI YA KUINGIA', W / 2, py + 42, 7);
  c.fillStyle = CREAM; c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowOffsetY = 2; const ls = fit(c, pass.label || '', 600, 52, 32, cw - 140, DISPLAY);
  c.font = font(600, ls, DISPLAY); c.fillText(pass.label || '', W / 2, py + 96); c.shadowColor = 'transparent'; c.shadowOffsetY = 0;

  // Who: name, title and branch.
  let y = py + ph + 64;
  // Above the name: the guest's job title from the guest list, or "Guest · Mgeni" when there is none.
  const max = cw - 120, job = String(guest.category || '').trim().toUpperCase();
  c.fillStyle = GREEN; c.font = font(700, 20);
  if (job) { c.letterSpacing = '3px'; const jl = wrap(c, job, max).slice(0, 2); c.letterSpacing = '0px'; jl.forEach((l, i) => spaced(c, l, W / 2, y + i * 28, 3)); y += (jl.length - 1) * 28; }
  else spaced(c, 'GUEST  ·  MGENI', W / 2, y, 6);
  const name = guestName(guest);
  const ns = fit(c, name, 600, 64, 44, max, DISPLAY); c.font = font(600, ns, DISPLAY); c.fillStyle = INK;
  wrap(c, name, max).slice(0, 2).forEach((l, i) => c.fillText(l, W / 2, y + 70 + i * (ns + 6)));
  y += 70 + (Math.min(2, wrap(c, name, max).length) - 1) * (ns + 6);
  const role = roleLine(guest);
  if (role) { c.font = font(600, 26); c.fillStyle = MUTED; c.fillText(wrap(c, role, max)[0], W / 2, y + 46); y += 46; }

  // When and where, in two columns.
  c.textAlign = 'left'; y += 64;
  const chip = (x, w) => { c.save(); c.shadowColor = 'rgba(11,79,36,.18)'; c.shadowBlur = 18; c.shadowOffsetY = 6; rr(c, x - 22, y - 38, w + 44, 190, 22); c.fillStyle = '#fff'; c.fill(); c.restore(); c.fillStyle = GOLD; c.fillRect(x - 2, y - 38, w + 4, 0); rr(c, x - 22, y - 38, w + 44, 6, 3); c.fill(); };
  chip(cx + 64, 396); chip(cx + 520, cw - 520 - 56);
  const col = (x, label, main, sub, w) => {
    c.fillStyle = GREEN; c.font = font(700, 18); spaced(c, label, x, y, 4);
    c.fillStyle = INK; c.font = font(700, 27); let yy = y + 40;
    wrap(c, main, w).slice(0, 2).forEach(l => { c.fillText(l, x, yy); yy += 35; });
    if (sub) { c.fillStyle = MUTED; c.font = font(500, 23); wrap(c, sub, w).slice(0, 2).forEach(l => { c.fillText(l, x, yy); yy += 30; }); }
    return yy;
  };
  const multi = (pass.days || []).length > 1, place = placeLines(pass);
  const end = Math.max(
    col(cx + 64, 'DATE  ·  TAREHE', daysText(pass.days) || event.dates || '', [pass.time, multi ? 'Scanned each day' : ''].filter(Boolean).join(' · '), 440),
    col(cx + 520, 'VENUE  ·  UKUMBI', place[0] || event.venue || '', place[1] || '', cw - 520 - 56)
  );

  // The QR panel: CRDB green pattern, the QR on a white card with gold corner marks, the pass number in a pill.
  const cardB = cy + ch, creditY = cardB - 44, footY = creditY - 88;
  const ty = Math.max(end + 40, y + 186);
  // The real rainforest from the artwork, darker at the top and bottom so the words stay readable.
  c.save(); c.beginPath(); c.rect(cx, ty, cw, footY - ty); c.clip();
  if (forest) cover(c, forest, cx, ty, cw, footY - ty, 0.5, 0.4); else green();
  const vg = c.createLinearGradient(0, ty, 0, footY); vg.addColorStop(0, 'rgba(4,40,20,.6)'); vg.addColorStop(0.3, 'rgba(4,40,20,.1)'); vg.addColorStop(0.75, 'rgba(4,40,20,.15)'); vg.addColorStop(1, 'rgba(4,40,20,.6)'); c.fillStyle = vg; c.fillRect(cx, ty, cw, footY - ty);
  c.restore();

  c.textAlign = 'center'; c.fillStyle = GOLD; c.font = font(700, 22); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 6;
  spaced(c, 'SCAN AT THE ENTRANCE  ·  ONYESHA MLANGONI', W / 2, ty + 58, 5); c.shadowColor = 'transparent'; c.shadowBlur = 0;

  // The real entry arch (with the CRDB badge), wider than the pass so the doorway and the QR stay large.
  const sw = cw * ARCH_SCALE, sh = sw * QR_BOX.h / QR_BOX.w, sx = (W - sw) / 2, sy = ty + 84, k = sw / QR_BOX.w;
  if (arch) { c.save(); c.beginPath(); c.rect(cx, ty, cw, footY - ty); c.clip(); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 28; c.shadowOffsetY = 12; c.drawImage(arch, sx, sy, sw, sh); c.restore(); }
  const qs = QR_BOX.s * k, qy = sy + QR_BOX.y * k, bx = sx + QR_BOX.x * k, by = qy, bw = qs;
  c.save(); c.shadowColor = 'rgba(0,20,8,.55)'; c.shadowBlur = 26; c.shadowOffsetY = 10; rr(c, bx + 4, by + 4, bw - 8, bw - 8, 18); c.fillStyle = '#fff'; c.fill(); c.restore();
  qr(c, passQr(code), (W - qs) / 2, qy, qs);
  c.textAlign = 'center';
  const label = 'PASS NO.  ' + codeGroups(code); c.font = font(700, 24);
  c.letterSpacing = '3px'; const tw = c.measureText(label).width; c.letterSpacing = '0px';
  const pyy = sy + sh + 22; rr(c, (W - tw) / 2 - 28, pyy, tw + 56, 52, 26); c.fillStyle = CREAM; c.fill();
  c.fillStyle = DEEP; spaced(c, label, W / 2, pyy + 35, 3);

  // The wooden plank with the tagline, then the Trinity Mark credit on cream at the very bottom.
  plank(c, cx, footY, cw, 88, wood);
  c.fillStyle = CREAM; c.font = font(700, 20); c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowOffsetY = 2;
  spaced(c, 'ONE TEAM  ·  ONE AMBITION  ·  ONE FUTURE', W / 2, footY + 53, 5); c.shadowColor = 'transparent'; c.shadowOffsetY = 0;
  c.fillStyle = CREAM; c.fillRect(cx, creditY, cw, cardB - creditY);
  c.fillStyle = MUTED; c.font = font(600, 12); c.textAlign = 'right'; spaced(c, 'EVENT EXPERIENCE BY', W / 2 - 8, creditY + 27, 2);
  if (logo) { const lh = 22, lw = lh * logo.width / logo.height; c.globalAlpha = .85; c.drawImage(logo, W / 2 + 4, creditY + 11, lw, lh); c.globalAlpha = 1; }
  else { c.textAlign = 'left'; c.fillStyle = INK; c.font = font(700, 13); c.fillText('Trinity Mark Solutions', W / 2 + 4, creditY + 27); }
  c.textAlign = 'center';
  c.restore();

  c.save(); rr(c, cx, cy, cw, ch, 36); c.strokeStyle = 'rgba(255,248,236,.9)'; c.lineWidth = 5; c.stroke(); c.restore();
  // Notches cut into the card where the green panel starts (the outer pattern shows through).
  c.save(); c.beginPath(); c.arc(cx, ty, 24, 0, Math.PI * 2); c.arc(cx + cw, ty, 24, 0, Math.PI * 2); c.clip(); green(); c.restore();
  c.fillStyle = 'rgba(255,255,255,.8)'; c.font = font(600, 17); c.textAlign = 'center'; c.fillText('Technology partner · Bermi Techs', W / 2, H - 22); c.textAlign = 'left';
  return cv;
}

const fileName = (pass, guest, ext) => ['CRDB', slug(pass.label) || 'Pass', slug(guest.full_name)].filter(Boolean).join('-') + '.' + ext;
const blobOf = (cv, type, q) => new Promise((res, rej) => cv.toBlob(b => (b ? res(b) : rej(new Error('image'))), type, q));

export function download(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
// iPhones have no Downloads folder for images: the share sheet ("Save Image") is the way into Photos there.
async function keep(blob, name, title) {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent || '');
  if (ios && navigator.canShare) {
    const file = new File([blob], name, { type: blob.type });
    if (navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  }
  download(blob, name);
}

export async function savePass(args) {
  const cv = await drawPass(args);
  await keep(await blobOf(cv, 'image/png'), fileName(args.pass, args.guest, 'png'), args.pass.label);
}

// Every pass in one PDF, one pass per page (JPEG keeps the file small for phones on 3G).
export async function savePdf({ event, guest, passes }) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: [W / 2, H / 2], compress: true });
  for (let i = 0; i < passes.length; i++) {
    const cv = await drawPass({ event, guest, pass: passes[i].pass, code: passes[i].code });
    if (i) doc.addPage([W / 2, H / 2], 'portrait');
    doc.addImage(cv.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, W / 2, H / 2);
  }
  const blob = doc.output('blob');
  await keep(blob, ['CRDB', 'Passes', slug(guest.full_name)].filter(Boolean).join('-') + '.pdf', event.title || 'Passes');
}
