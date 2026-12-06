// Client portal figures, worked out from portalStats() and portalGuests() (pure functions, so they are tested
// directly and the screens stay simple). Times are shown in Tanzania time (UTC+3, no daylight saving).

export const TZ_MS = 3 * 36e5;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const n0 = v => Math.round(+v || 0).toLocaleString('en-US');
export const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);
// Today in Tanzania as 'YYYY-MM-DD' (the same rule as the server's scan day).
export const tzDay = (d = new Date()) => new Date(d.getTime() + TZ_MS).toISOString().slice(0, 10);
// 'YYYY-MM-DD' → 'Thu 11 Dec'.
export function dayLabel(day, long = false) {
  const d = new Date(day + 'T00:00:00Z'); if (isNaN(d)) return day || '';
  return DAYS[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + (long ? ' ' + d.getUTCFullYear() : '');
}
// An ISO time → 'hh:mm' in Tanzania (empty when missing).
export function tzTime(iso, secs = false) {
  if (!iso) return '';
  const d = new Date(new Date(iso).getTime() + TZ_MS); if (isNaN(d)) return '';
  const p = v => String(v).padStart(2, '0');
  return p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()) + (secs ? ':' + p(d.getUTCSeconds()) : '');
}
export const tzDateTime = iso => (iso ? dayLabel(tzDay(new Date(iso))) + ' ' + tzTime(iso) : '');

export const passLabel = (event, kind) => ((event && event.passes) || []).find(p => p.kind === kind)?.label || kind;
// Short pass name for tight places: "Branch Managers Conference" → "Conference".
export function passShort(event, kind) {
  const l = passLabel(event, kind);
  if (/conference/i.test(l)) return 'Conference';
  return l.length > 18 ? l.split(' ').slice(-2).join(' ') : l;
}

// ——— Invitation reach ———
// SMS: each guest has one status, so "sent" counts everyone the message left for (sent + delivered).
// Emails go by mail merge: TMS enters counts per batch, or marks guests one by one; the larger is shown.
export function reach(s) {
  const sms = (s && s.sms) || {};
  const delivered = +sms.delivered || 0, sent = (+sms.sent || 0) + delivered;
  const batches = +s?.email_batches || 0, marked = +s?.email_marked || 0;
  return {
    invited: +s?.invited || 0,
    smsSent: sent, smsDelivered: delivered, smsFailed: +sms.failed || 0, smsQueued: +sms.queued || 0,
    emailsSent: Math.max(batches, marked), emailsBounced: +s?.email_bounced || 0, emailBy: batches >= marked ? 'batches' : 'marked',
    opened: +s?.opened || 0, hasPhone: +s?.has_phone || 0, hasEmail: +s?.has_email || 0
  };
}

export function answers(s) {
  const invited = +s?.invited || 0, yes = +s?.yes || 0, no = +s?.no || 0;
  const pending = s && s.pending != null ? +s.pending : Math.max(0, invited - yes - no);
  return { invited, yes, no, pending, yesPct: pct(yes, invited), noPct: pct(no, invited), pendingPct: pct(pending, invited) };
}

// ——— Check-in ———
// One row per pass and day: how many of the confirmed holders of that pass came in. Days come from the event
// (event.passes[].days) plus any other day that has scans (a rehearsal before the event), marked as such.
export function checkins(event, stats, guests = [], today = tzDay()) {
  const scans = (stats && stats.scans) || [], tickets = (stats && stats.tickets) || {};
  const rows = [];
  ((event && event.passes) || []).forEach(p => {
    const holders = tickets[p.kind] != null ? +tickets[p.kind] : guests.filter(g => g.rsvp === 'yes' && (g.passes || []).includes(p.kind)).length;
    const days = (p.days || []).slice();
    scans.filter(x => x.kind === p.kind && !days.includes(x.day)).forEach(x => { if (!days.includes(x.day)) days.push(x.day); });
    days.sort().forEach(day => {
      const n = scans.filter(x => x.kind === p.kind && x.day === day).reduce((a, x) => a + (+x.n || 0), 0);
      rows.push({ kind: p.kind, label: p.label, short: passShort(event, p.kind), venue: p.sub || p.venue || '', day, dayLabel: dayLabel(day), n, of: holders, pct: pct(n, holders), today: day === today, extra: !(p.days || []).includes(day) });
    });
  });
  return rows;
}
// Event days (any pass) in order, and whether today is one of them.
export const eventDays = event => [...new Set(((event && event.passes) || []).flatMap(p => p.days || []))].sort();

// Arrivals per 15 minutes on one day, per pass, from the guests' scans. Returns {buckets:[{t:'08:15', byKind:{}, n}], kinds, max}.
export function arrivals(guests, day, step = 15) {
  const per = new Map(), kinds = [];
  (guests || []).forEach(g => (g.scans || []).forEach(s => {
    if (s.day !== day || !s.at) return;
    const t = new Date(new Date(s.at).getTime() + TZ_MS); if (isNaN(t)) return;
    const m = t.getUTCHours() * 60 + Math.floor(t.getUTCMinutes() / step) * step;
    if (!per.has(m)) per.set(m, {});
    const b = per.get(m); b[s.kind] = (b[s.kind] || 0) + 1;
    if (!kinds.includes(s.kind)) kinds.push(s.kind);
  }));
  if (!per.size) return { buckets: [], kinds, max: 0, total: 0 };
  const ms = [...per.keys()], lo = Math.min(...ms), hi = Math.max(...ms), buckets = [];
  let max = 0, total = 0;
  for (let m = lo; m <= hi; m += step) {
    const byKind = per.get(m) || {}, n = Object.values(byKind).reduce((a, v) => a + v, 0);
    max = Math.max(max, n); total += n;
    buckets.push({ t: String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'), byKind, n });
  }
  return { buckets, kinds, max, total };
}
// Days that have at least one scan with a time.
export const scanDays = guests => [...new Set((guests || []).flatMap(g => (g.scans || []).filter(s => s.at).map(s => s.day)))].sort();

// ——— Guest list ———
export const RSVP = { yes: 'Confirmed', no: 'Declined', pending: 'No answer yet' };
export const rsvpText = r => RSVP[r] || RSVP.pending;
export const checkedIn = (g, kind = '', day = '') => (g.scans || []).some(s => (!kind || s.kind === kind) && (!day || s.day === day));
const low = v => String(v || '').toLowerCase();

// f: {q, status: all|yes|no|pending|in|out, kind, day, branch, zone}
export function filterGuests(guests, f = {}) {
  const q = low(f.q).trim(), qd = q.replace(/\D/g, '');
  return (guests || []).filter(g => {
    if (q) {
      const hit = low(g.full_name).includes(q) || low(g.branch).includes(q) || low(g.email).includes(q) || low(g.zone).includes(q) || low(g.title).includes(q)
        || (qd.length >= 3 && String(g.phone || '').replace(/\D/g, '').includes(qd.replace(/^0/, '')));
      if (!hit) return false;
    }
    if (f.kind && !(g.passes || []).includes(f.kind)) return false;
    if (f.branch && g.branch !== f.branch) return false;
    if (f.zone && g.zone !== f.zone) return false;
    switch (f.status) {
      case 'yes': case 'no': case 'pending': return (g.rsvp || 'pending') === f.status;
      case 'in': return checkedIn(g, f.kind, f.day);
      case 'out': return g.rsvp === 'yes' && !checkedIn(g, f.kind, f.day);
      default: return true;
    }
  });
}

const firstScan = (g, kind, day) => (g.scans || []).filter(s => (!kind || s.kind === kind) && (!day || s.day === day)).map(s => s.at || '').sort()[0] || '';
const ORDER = { yes: 0, pending: 1, no: 2 };
export function sortGuests(list, key = 'name', dir = 1) {
  const by = {
    name: g => low(g.full_name), branch: g => low(g.branch) + ' ' + low(g.full_name), zone: g => low(g.zone) + ' ' + low(g.full_name),
    rsvp: g => (ORDER[g.rsvp] ?? 1) + ' ' + low(g.full_name), checkin: g => (firstScan(g) || 'z') + low(g.full_name)
  }[key] || (g => low(g.full_name));
  return list.slice().sort((a, b) => { const x = by(a), y = by(b); return x < y ? -dir : x > y ? dir : 0; });
}
export const options = (guests, field) => [...new Set((guests || []).map(g => String(g[field] || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));

// ——— Downloads (rows for Excel / PDF) ———
const smsText = v => ({ none: 'Not sent', queued: 'Sending', sent: 'Sent', delivered: 'Delivered', failed: 'Failed' }[v] || 'Not sent');
const emailText = v => ({ sent: 'Sent', bounced: 'Bounced' }[v] || '');
const checkinText = (event, g) => (g.scans || []).map(s => passShort(event, s.kind) + ' ' + dayLabel(s.day) + (s.at ? ' ' + tzTime(s.at) : '')).join('; ');
const passesText = (event, g) => (g.passes || []).map(k => passLabel(event, k)).join(', ');
const base = g => ({ Name: g.full_name || '', Title: g.title || '', Branch: g.branch || '', Zone: g.zone || '', Category: g.category || '', Phone: g.phone || '', Email: g.email || '' });
const byName = list => list.slice().sort((a, b) => String(a.full_name || '').localeCompare(String(b.full_name || '')));

export function fullRows(event, guests) {
  return byName(guests).map(g => Object.assign(base(g), {
    Passes: passesText(event, g), Answer: rsvpText(g.rsvp), 'Answered at': tzDateTime(g.rsvp_at), 'Opened link': g.opened ? 'Yes' : 'No',
    SMS: smsText(g.sms), 'Email (mail merge)': emailText(g.email_status), 'Checked in': checkinText(event, g)
  }));
}
export function confirmedRows(event, guests) {
  return byName(guests.filter(g => g.rsvp === 'yes')).map(g => Object.assign(base(g), { Passes: passesText(event, g), 'Confirmed at': tzDateTime(g.rsvp_at), 'Checked in': checkinText(event, g) }));
}
export function noAnswerRows(event, guests) {
  return byName(guests.filter(g => (g.rsvp || 'pending') === 'pending')).map(g => Object.assign(base(g), { 'Opened link': g.opened ? 'Yes' : 'No', SMS: smsText(g.sms), 'Email (mail merge)': emailText(g.email_status) }));
}
// Everyone confirmed who holds the pass, checked in or not, with the time they came in that day (first scan).
export function checkinRows(event, guests, kind, day) {
  const list = byName(guests.filter(g => g.rsvp === 'yes' && (g.passes || []).includes(kind)));
  return list.map(g => { const at = firstScan(g, kind, day); return Object.assign(base(g), { Pass: passLabel(event, kind), Day: dayLabel(day, true), 'Checked in': at || checkedIn(g, kind, day) ? 'Yes' : 'No', 'Check-in time': tzTime(at) }); });
}

// File names like CRDB-BMC-2026-checkin-conference-2026-12-11.xlsx
export function fileName(event, what, ext = 'xlsx', kind = '', day = '') {
  const id = String((event && event.id) || 'event').toUpperCase().replace(/[^A-Z0-9-]+/g, '-');
  return [id, what, kind, day].filter(Boolean).join('-').replace(/-+/g, '-') + '.' + ext;
}
