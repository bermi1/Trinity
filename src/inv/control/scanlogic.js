// The door scanner's rules: what each scan result looks like, and how the scanner keeps working without internet.
// Offline: the passes are downloaded before the doors open; a scan that cannot reach the server is decided here
// from that copy (plus the codes this phone let in today) and queued with its time, then sent when back online.
// The queue lives in localStorage and an item leaves it only once the server has answered it.
import { tzDay, QR_PREFIX } from '../api';
import { fmtTime, fmtDay } from './logic';

export const SK = { cache: 'tm-inv-scan-cache', queue: 'tm-inv-scan-queue', seen: 'tm-inv-scan-seen', door: 'tm-inv-scan-door', device: 'tm-inv-scan-device' };
const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

// What the QR holds: "TMS1:<code>" (the code alone is accepted too, e.g. typed).
export const cleanCode = raw => String(raw || '').trim().replace(new RegExp('^' + QR_PREFIX), '');

// ——— Downloaded passes ———
// tickets: listTickets(); scans: listScans() (to know who is already in); phones: {guest_id: phone} for search.
export function cacheTickets(tickets, scans, event, phones = {}) {
  const data = { at: new Date().toISOString(), event: { passes: (event && event.passes) || [], rehearsal: !!(event && event.rehearsal) }, tickets: tickets.map(t => ({ code: t.code, kind: t.kind, guest_id: t.guest_id, full_name: t.full_name || '', title: t.title || '', branch: t.branch || '', category: t.category || '', rsvp: t.rsvp, phone: phones[t.guest_id] || '' })) };
  write(SK.cache, data);
  // Scans already on the server: the live rows name the ticket by guest and pass, the demo rows by code.
  const code = new Map(data.tickets.map(t => [t.guest_id + '|' + t.kind, t.code]));
  const seen = readSeen();
  (scans || []).forEach(s => { const c = s.ticket_code || code.get(s.guest_id + '|' + s.kind); if (c) markSeen(seen, c, String(s.day).slice(0, 10), s.scanned_at); });
  writeSeen(seen);
  return data;
}
export const readCache = () => read(SK.cache, null);
// Rehearsal can be switched while the scanner is open: keep the copy in step.
export function cacheEvent(event) { const c = readCache(); if (c && event) { c.event = { passes: event.passes || c.event.passes, rehearsal: !!event.rehearsal }; write(SK.cache, c); } }

// Codes let in by day: {"2026-12-11": {code: at}}. Older days are dropped.
export function readSeen() { return read(SK.seen, {}); }
export function writeSeen(seen) { const keep = {}; Object.keys(seen).sort().slice(-4).forEach(d => { keep[d] = seen[d]; }); write(SK.seen, keep); }
export function markSeen(seen, code, day, at) { seen[day] = seen[day] || {}; if (!seen[day][code]) seen[day][code] = at; return seen; }

// ——— Deciding at the door without the server (same rules as inv_scan) ———
export function localDecide(code, door, at, cache) {
  const t = cache && cache.tickets.find(x => x.code === code);
  if (!t) return { result: 'unknown' };
  const base = { full_name: t.full_name, title: t.title, kind: t.kind, branch: t.branch };
  // Demo pass: welcomed every time (at its own door), any day, and not remembered as checked in.
  if (t.demo && (!door || t.kind === door)) return Object.assign({ result: 'ok', demo: true, at, category: t.category }, base);
  if (t.rsvp !== 'yes') return Object.assign({ result: 'not_confirmed' }, base);
  if (door && t.kind !== door) return Object.assign({ result: 'wrong_pass' }, base);
  const day = tzDay(new Date(at)), p = (cache.event.passes || []).find(x => x.kind === t.kind);
  if (!cache.event.rehearsal && p && p.days && p.days.length && !p.days.includes(day)) return Object.assign({ result: 'wrong_day', day }, base);
  // Once per day: a pass already let in today is "already in"; a conference pass used yesterday checks in again today.
  const seen = readSeen(), first = seen[day] && seen[day][code];
  if (first) return Object.assign({ result: 'already', at: first }, base);
  writeSeen(markSeen(seen, code, day, at));
  return Object.assign({ result: 'ok', at, category: t.category }, base);
}

// ——— Queue of scans made offline ———
export const readQueue = () => read(SK.queue, []);
export function queueScan(item) { const q = readQueue(); q.push(item); write(SK.queue, q); return q.length; }
// Sends the queue in order. Stops at the first scan that still cannot reach the server; nothing is dropped
// unless the server answered it. Returns {sent, left, answers}.
export async function syncQueue(scanFn) {
  let q = readQueue(); const answers = [];
  while (q.length) {
    const it = q[0];
    let r; try { r = await scanFn(it.code, it.kind, it.at, it.device); } catch (e) { r = { error: String(e && e.message || e) }; }
    if (!r || !r.result) break;
    answers.push(Object.assign({ code: it.code }, r));
    // Re-read: a scan may have been queued while this one was on its way.
    q = readQueue(); q = q.filter(x => !(x.code === it.code && x.at === it.at)); write(SK.queue, q);
  }
  return { sent: answers.length, left: readQueue().length, answers };
}

// ——— One scan: the server when it answers, else the downloaded copy ———
// deps: {scan, online, now, timeout}. Returns the result plus offline: true when decided here.
export const isOfflineError = r => !!(r && r.error && /connection|network|fetch|timed out|offline/i.test(r.error));
export async function checkIn(raw, door, device, deps) {
  const code = cleanCode(raw), at = (deps.now ? deps.now() : new Date()).toISOString();
  if (!code) return { result: 'unknown' };
  let r = null;
  if (deps.online !== false) {
    const wait = new Promise(res => setTimeout(() => res({ error: 'Connection timed out' }), deps.timeout || 6000));
    try { r = await Promise.race([deps.scan(code, door, null, device), wait]); } catch (e) { r = { error: 'No connection' }; }
    if (r && r.result) {
      // Remember who is in, so this phone still knows if the internet drops.
      if (r.result === 'ok' || r.result === 'already') { const seen = readSeen(); writeSeen(markSeen(seen, code, tzDay(new Date(r.at || at)), r.at || at)); }
      return r;
    }
  }
  // No answer from the server (no internet, or e.g. a sign-in that ran out): the door keeps working from the
  // downloaded passes, and the scan waits in the queue.
  const cache = readCache();
  if (!cache) return { result: 'error', error: (r && r.error && !isOfflineError(r) ? r.error : 'No connection') + ' · and the passes were not downloaded on this phone' };
  const local = localDecide(code, door, at, cache);
  if (local.result === 'ok') queueScan({ code, kind: door || local.kind, at, device });
  return Object.assign(local, { offline: true }, r && r.error && !isOfflineError(r) ? { problem: r.error } : {});
}

// ——— How each result is shown to the usher ———
// tone: ok (green), warn (amber), bad (red).
export function resultView(r, event) {
  const passes = (event && event.passes) || [];
  const pass = passes.find(p => p.kind === (r && r.kind)) || {};
  const who = [r && r.title, r && r.full_name].filter(Boolean).join(' ');
  switch (r && r.result) {
    case 'ok': return { tone: 'ok', head: 'WELCOME', name: who, sub: r.branch || '', note: r.offline ? 'Checked in offline · will sync' : '' };
    case 'already': return { tone: 'warn', head: 'ALREADY CHECKED IN', name: who, sub: 'First check-in today at ' + fmtTime(r.at), note: 'Same pass used twice · check the guest' };
    case 'wrong_pass': return { tone: 'bad', head: 'WRONG ENTRANCE', name: who, sub: 'This is a ' + (pass.label || r.kind) + ' pass', note: pass.sub ? 'Send the guest to ' + pass.sub : '' };
    case 'wrong_day': return { tone: 'warn', head: 'NOT TODAY', name: who, sub: 'This pass is for ' + (pass.days || []).map(fmtDay).join(' · '), note: (pass.label || '') };
    case 'not_confirmed': return { tone: 'bad', head: 'NOT CONFIRMED', name: who, sub: 'This guest declined or has not confirmed', note: 'Ask the guest to confirm with their link, or call the desk' };
    case 'inside': return { tone: 'ok', head: 'INSIDE', name: who, sub: 'Checked in at ' + fmtTime(r.at) + (r.offline ? ' · from this phone' : ''), note: 'Let them in' };
    case 'not_in': return { tone: 'bad', head: 'NOT CHECKED IN', name: who, sub: r.rsvp && r.rsvp !== 'yes' ? 'Has not confirmed' : 'This guest has not been checked in', note: 'Send them to the entrance to check in' };
    case 'unknown': return { tone: 'bad', head: 'UNKNOWN PASS', name: '', sub: 'This QR is not a pass for this event', note: '' };
    default: return { tone: 'bad', head: 'COULD NOT CHECK', name: '', sub: (r && r.error) || 'Try again', note: '' };
  }
}

// The same QR is read many times a second while it is in front of the camera: ignore repeats within 3 s.
export function makeRepeatGuard(ms = 3000) {
  let last = '', when = 0;
  return (code, now = Date.now()) => { if (code === last && now - when < ms) return false; last = code; when = now; return true; };
}

// This phone's name in the scan log (door + a short random id), kept for the device.
export function deviceId(door) {
  let id = read(SK.device, '');
  if (!id) { id = Math.random().toString(36).slice(2, 6); write(SK.device, id); }
  return (door || 'door') + ' · ' + id;
}

// Re-entry check without the internet: the downloaded passes and the check-ins this phone knows about.
export function localInside(code, cache) {
  const t = cache && cache.tickets.find(x => x.code === code);
  if (!t) return { result: 'unknown' };
  const mine = cache.tickets.filter(x => x.guest_id === t.guest_id).map(x => x.code);
  const seen = readSeen(), at = Object.keys(seen).sort().map(k => mine.map(c => seen[k] && seen[k][c]).find(Boolean)).find(Boolean);
  const base = { full_name: t.full_name, title: t.title, branch: t.branch, kind: t.kind, offline: true };
  return at ? Object.assign({ result: 'inside', at }, base) : Object.assign({ result: 'not_in', rsvp: t.rsvp }, base);
}
