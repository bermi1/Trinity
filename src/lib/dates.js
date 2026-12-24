// Dates typed by hand (12/12/2026, 09.12.2026, 2.December 2026, 2026-12-12) shown one way: 12 Dec 2026.
// Only the display changes; what was saved stays as typed. Anything else (TBC, ranges) shows as written.
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ok = (d, m, y) => { const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d; };
const out = (d, m, y) => (ok(d, m, y) ? String(d).padStart(2, '0') + ' ' + MON[m - 1] + ' ' + y : null);
export function niceDue(v) {
  const s = String(v == null ? '' : v).trim();
  if (!s) return '';
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (m) return out(+m[3], +m[2], +m[1]) || s;
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s);
  if (m) return out(+m[1], +m[2], +m[3]) || s;
  m = /^(\d{1,2})(?:st|nd|rd|th)?[.\s-]*([A-Za-z]{3,})[.,\s-]*(\d{4})$/.exec(s);
  if (m) { const k = MON.findIndex(x => m[2].toLowerCase().startsWith(x.toLowerCase())); if (k >= 0) return out(+m[1], k + 1, +m[3]) || s; }
  return s;
}
