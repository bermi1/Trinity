// Small text helpers for the guest page and the pass images (dates, names, pass codes).

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
// Event days are plain dates ('2026-12-11'): read them at noon UTC so no time zone moves them to another day.
const day = s => new Date(String(s) + 'T12:00:00Z');
const sorted = days => (days || []).filter(Boolean).slice().sort();

// "Fri 11 – Sat 12 December 2026", "Sat 12 December 2026", or the days joined with " · " when they are apart.
export function daysText(days) {
  const ds = sorted(days).map(day);
  if (!ds.length) return '';
  const one = (d, month = true, year = true) => WEEK[d.getUTCDay()] + ' ' + d.getUTCDate() + (month ? ' ' + MONTHS[d.getUTCMonth()] : '') + (year ? ' ' + d.getUTCFullYear() : '');
  if (ds.length === 1) return one(ds[0]);
  const a = ds[0], b = ds[ds.length - 1];
  const together = ds.every((d, i) => i === 0 || (d - ds[i - 1]) === 864e5) && a.getUTCMonth() === b.getUTCMonth();
  if (together) return one(a, false, false) + ' – ' + one(b);
  return ds.map((d, i) => one(d, true, i === ds.length - 1)).join(' · ');
}

// The little calendar tile on each part of the invitation: "11–12" over "DEC".
export function dateTile(days) {
  const ds = sorted(days).map(day);
  if (!ds.length) return null;
  const a = ds[0], b = ds[ds.length - 1];
  return { top: ds.length > 1 ? a.getUTCDate() + '–' + b.getUTCDate() : String(a.getUTCDate()), bottom: MONTHS[a.getUTCMonth()].slice(0, 3).toUpperCase() };
}

export const guestName = g => [g && g.title, g && g.full_name].filter(Boolean).join(' ');
export const roleLine = g => [g && g.branch, g && g.org].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(' · ');
// Pass codes are long: groups of four are easier to read out at a desk if the QR will not scan.
export const codeGroups = code => (String(code || '').match(/.{1,4}/g) || []).join(' ');
// Where a part takes place: its room/place, then the venue ("The Hub" + "The Hub, Arusha" shows once).
export function placeLines(p) {
  const sub = String((p && p.sub) || '').trim(), venue = String((p && p.venue) || '').trim();
  if (sub && venue && venue.toLowerCase().startsWith(sub.toLowerCase())) return [venue];
  return [sub, venue].filter(Boolean);
}

// The parts of the event this guest is invited to (in the event's order; passes come from data, never fixed).
export function partsOf(data) {
  const all = (data && data.event && data.event.passes) || [], mine = data && data.guest && data.guest.passes;
  return mine && mine.length ? all.filter(p => mine.includes(p.kind)) : all;
}

// The guest's tickets with their pass details, in the event's order.
export function passesOf(data) {
  const all = (data && data.event && data.event.passes) || [], rank = k => { const i = all.findIndex(p => p.kind === k); return i < 0 ? 99 : i; };
  return ((data && data.tickets) || []).slice().sort((a, b) => rank(a.kind) - rank(b.kind))
    .map(t => ({ code: t.code, kind: t.kind, pass: all.find(p => p.kind === t.kind) || { kind: t.kind, label: t.kind, days: [] } }));
}

export const slug = s => String(s || '').normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-');
