// Invitation events (RSVP) data: one module for the guest page, the client portal and TMS Event Control.
// Live: the tables live in their own schema `inv` (never touched directly, apart from the office system's tables);
// this module only calls the public.inv_* functions (migrations 20261206000000 and 20261206100000).
// Without a database (demo and tests) everything is kept in this browser with the same rules as the server.
import { supabase } from '../lib/supabase';

export const EVENT = 'crdb-bmc-2026';
export const QR_PREFIX = 'TMS1:';

const clean = e => String((e && e.message) || e || 'Something went wrong').replace(/^.*?ERROR:\s*/, '');
const offline = e => /fetch|network|Failed to fetch|Load failed/i.test(String((e && e.message) || e || ''));
const fail = e => ({ error: offline(e) ? 'No connection · check the internet and try again' : clean(e) });
export const digits = v => String(v || '').replace(/\D/g, '');
// The same number written as 07…, 7… or +255 7… is one person: compare the last 9 digits.
export const phoneKey = v => digits(v).slice(-9);
// The guest's personal link: the event's short name, then the secret token (old /i/ links keep working).
export const INVITE_PATH = '/bmc26/';
export const inviteUrl = token => (typeof location !== 'undefined' ? location.origin : '') + INVITE_PATH + token;
export const passQr = code => QR_PREFIX + code;
export const tzDay = (d = new Date()) => new Date(d.getTime() + 3 * 36e5).toISOString().slice(0, 10);

// ——— Demo store (no database) ———
const LK = 'tm-inv-demo';
const ABC = '23456789abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
const rand = n => Array.from({ length: n }, () => ABC[Math.floor(Math.random() * ABC.length)]).join('');
export const DEMO_EVENT = {
  id: EVENT, client: 'CRDB Bank', title: 'Branch Managers Conference 2026', subtitle: 'CRDB NI MIMI', tagline: 'One Team · One Ambition · One Future',
  venue: 'Mt Meru Hotel, Arusha', dates: '10 – 11 December 2026', open: true, rehearsal: true,
  passes: [
    { kind: 'conference', label: 'Branch Managers Conference', sub: 'Main Hall · Mt Meru Hotel', venue: 'Mt Meru Hotel, Arusha', days: ['2026-12-10', '2026-12-11'], time: '' },
    { kind: 'cocktail', label: 'Cocktail Party', sub: 'The Hub', venue: 'The Hub, Arusha', days: ['2026-12-11'], time: '' }
  ],
  sms_text: 'CRDB Bank invites {name} to Branch Managers Conference 10-11 Dec, Mt Meru Hotel Arusha. Confirm: {link}',
  wa_template_id: '', voice_lang: 'sw', voice_caller: '',
  voice_text: 'Habari {name}. Mimi ni {caller} kutoka CRDB Bank. Tunakukumbusha kuwa umealikwa kwenye Mkutano wa Mameneja wa Matawi wa CRDB 2026, tarehe kumi na kumi na moja Desemba, katika Hoteli ya Mount Meru, Arusha, na hafla ya cocktail tarehe kumi na moja, The Hub. Kama bado hujathibitisha, tafadhali tumia kiungo tulichokutumia kwa SMS. Asante, tukutane Arusha. CRDB ni mimi!'
};
// The voice reminder in English (the Swahili one above is the default).
export const VOICE_EN = 'Hello {name}. This is {caller} from CRDB Bank. A friendly reminder: you are invited to the CRDB Branch Managers Conference 2026, on the tenth and eleventh of December, at the Mount Meru Hotel in Arusha, with the cocktail party on the eleventh at The Hub. If you have not yet confirmed, please use the link we sent you by SMS. Thank you, and see you in Arusha. CRDB ni mimi!';
export const VOICE_SW = DEMO_EVENT.voice_text;
const blank = () => ({ event: DEMO_EVENT, guests: [], tickets: [], scans: [], batches: [], portal: [{ username: 'crdb', password: 'crdb-demo-2026', name: 'CRDB Bank' }], sessions: {} });
export function demo() { try { return JSON.parse(localStorage.getItem(LK)) || blank(); } catch (e) { return blank(); } }
export function saveDemo(d) { try { localStorage.setItem(LK, JSON.stringify(d)); } catch (e) { /* storage full */ } }
export const resetDemo = () => saveDemo(blank());

function statsOf(d) {
  const g = d.guests, by = f => g.filter(f).length, sms = {};
  g.forEach(x => { sms[x.sms_status] = (sms[x.sms_status] || 0) + 1; });
  const scans = {}; d.scans.forEach(s => { const k = s.kind + '|' + s.day; scans[k] = (scans[k] || 0) + 1; });
  const tickets = {}; d.tickets.forEach(t => { const x = g.find(y => y.id === t.guest_id); if (x && x.rsvp === 'yes') tickets[t.kind] = (tickets[t.kind] || 0) + 1; });
  return {
    invited: g.length, yes: by(x => x.rsvp === 'yes'), no: by(x => x.rsvp === 'no'), pending: by(x => x.rsvp === 'pending'), opened: by(x => x.opened_at),
    sms, email_marked: by(x => x.email_status === 'sent'), email_bounced: by(x => x.email_status === 'bounced'),
    email_batches: d.batches.reduce((a, b) => a + b.sent, 0), has_email: by(x => x.email), has_phone: by(x => x.phone),
    scans: Object.keys(scans).sort().map(k => ({ kind: k.split('|')[0], day: k.split('|')[1], n: scans[k] })), tickets, at: new Date().toISOString()
  };
}
function openOf(d, g) {
  return {
    guest: { full_name: g.full_name, title: g.title, org: g.org, branch: g.branch, category: g.category, rsvp: g.rsvp, rsvp_at: g.rsvp_at, passes: g.passes },
    event: d.event,
    tickets: g.rsvp === 'yes' ? d.tickets.filter(t => t.guest_id === g.id).map(t => ({ kind: t.kind, code: t.code })) : []
  };
}

// ——— Guest (public, by secret token) ———
export async function openInvite(token) {
  if (!supabase) {
    const d = demo(), g = d.guests.find(x => x.token === token);
    if (!g) return { error: 'Invitation not found' };
    if (!g.opened_at) { g.opened_at = new Date().toISOString(); saveDemo(d); }
    return openOf(d, g);
  }
  try { const { data, error } = await supabase.rpc('inv_open', { p_token: token }); if (error) throw error; return data; } catch (e) { return fail(e); }
}

export async function answer(token, yes, note = '') {
  if (!supabase) {
    const d = demo(), g = d.guests.find(x => x.token === token);
    if (!g) return { error: 'Invitation not found' };
    if (!d.event.open) return { error: 'Reservations are closed' };
    Object.assign(g, { rsvp: yes ? 'yes' : 'no', rsvp_at: new Date().toISOString(), rsvp_note: String(note || '').slice(0, 500), opened_at: g.opened_at || new Date().toISOString() });
    if (yes) g.passes.forEach(k => { if (!d.tickets.some(t => t.guest_id === g.id && t.kind === k)) d.tickets.push({ id: 'T' + rand(8), guest_id: g.id, kind: k, code: rand(12) }); });
    saveDemo(d);
    return openOf(d, g);
  }
  try { const { data, error } = await supabase.rpc('inv_answer', { p_token: token, p_yes: !!yes, p_note: note || '' }); if (error) throw error; return data; } catch (e) { return fail(e); }
}

// ——— Client portal (own username/password, read-only) ———
const PK = 'tm-inv-portal';
export const portalSession = () => { try { return JSON.parse(sessionStorage.getItem(PK)) || null; } catch (e) { return null; } };
const keepSession = s => { try { if (s) sessionStorage.setItem(PK, JSON.stringify(s)); else sessionStorage.removeItem(PK); } catch (e) { /* private mode */ } };

export async function portalLogin(username, password) {
  if (!supabase) {
    const d = demo(), u = d.portal.find(x => x.username === String(username || '').trim().toLowerCase() && x.password === password);
    if (!u) return { error: 'Wrong username or password' };
    const s = { session: rand(40), name: u.name, event: d.event }; d.sessions[s.session] = u.username; saveDemo(d); keepSession(s); return s;
  }
  try { const { data, error } = await supabase.rpc('inv_portal_login', { p_username: username, p_password: password }); if (error) throw error; keepSession(data); return data; } catch (e) { return fail(e); }
}
export async function portalLogout() {
  const s = portalSession(); keepSession(null);
  if (s && supabase) { try { await supabase.rpc('inv_portal_logout', { p_session: s.session }); } catch (e) { /* signed out here anyway */ } }
}
async function portalCall(fn, demoFn) {
  const s = portalSession(); if (!s) return { error: 'Signed out · sign in again', signedOut: true };
  if (!supabase) { const d = demo(); if (!d.sessions[s.session]) { keepSession(null); return { error: 'Signed out · sign in again', signedOut: true }; } return demoFn(d); }
  try { const { data, error } = await supabase.rpc(fn, { p_session: s.session }); if (error) throw error; return data; }
  catch (e) { const r = fail(e); if (/Signed out/.test(r.error)) { keepSession(null); r.signedOut = true; } return r; }
}
export const portalStats = () => portalCall('inv_portal_stats', statsOf);
export const portalGuests = () => portalCall('inv_portal_guests', d => d.guests.map(g => ({
  id: g.id, full_name: g.full_name, title: g.title, phone: g.phone, email: g.email, org: g.org, branch: g.branch, zone: g.zone, category: g.category, passes: g.passes,
  rsvp: g.rsvp, rsvp_at: g.rsvp_at, opened: !!g.opened_at, sms: g.sms_status, sms_at: g.sms_at, email_status: g.email_status, email_at: g.email_at,
  scans: d.scans.filter(s => s.guest_id === g.id).map(s => ({ kind: s.kind, day: s.day, at: s.scanned_at }))
})).sort((a, b) => a.full_name.localeCompare(b.full_name)));

// ——— TMS staff (signed in with an office account) ———
export async function getEvent(id = EVENT) {
  if (!supabase) return demo().event;
  const { data, error } = await supabase.rpc('inv_event_get', { p_event: id });
  if (error) return fail(error);
  return data;
}
export async function saveEvent(patch, id = EVENT) {
  if (!supabase) { const d = demo(); d.event = Object.assign({}, d.event, patch); saveDemo(d); return ''; }
  const { error } = await supabase.rpc('inv_event_save', { p_event: id, p_patch: patch });
  return error ? clean(error) : '';
}

// Every guest of the event (the list is small: hundreds), read page by page (the server returns at most 1000 rows).
export async function listGuests(id = EVENT) {
  if (!supabase) return demo().guests.slice().sort((a, b) => a.full_name.localeCompare(b.full_name));
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.rpc('inv_guests_list', { p_event: id, p_offset: from, p_limit: 1000 });
    if (error) return fail(error);
    const rows = data || []; out.push(...rows); if (rows.length < 1000) return out;
  }
}

// Adds guests from an imported list. rows: [{full_name, title, phone, email, org, branch, zone, category, passes}].
// A guest already on the list (same phone, else same email) is updated, not added twice. Returns {added, updated}.
export async function importGuests(rows, id = EVENT) {
  const ev = await getEvent(id); if (ev && ev.error) return ev;
  const all = (ev.passes || []).map(p => p.kind);
  const existing = await listGuests(id); if (existing.error) return existing;
  const byPhone = new Map(existing.filter(g => phoneKey(g.phone).length === 9).map(g => [phoneKey(g.phone), g]));
  const byEmail = new Map(existing.filter(g => g.email).map(g => [g.email.toLowerCase(), g]));
  const adds = [], updates = [];
  rows.forEach(r => {
    const name = String(r.full_name || '').trim(); if (name.length < 2) return;
    const row = { full_name: name, title: String(r.title || '').trim(), phone: String(r.phone || '').trim(), email: String(r.email || '').trim().toLowerCase(), org: String(r.org || '').trim(), branch: String(r.branch || '').trim(), zone: String(r.zone || '').trim(), category: String(r.category || '').trim(), passes: (r.passes && r.passes.length ? r.passes : all).filter(k => all.includes(k)) };
    const old = (phoneKey(row.phone).length === 9 && byPhone.get(phoneKey(row.phone))) || (row.email && byEmail.get(row.email));
    if (old) updates.push({ id: old.id, row }); else { adds.push(row); if (phoneKey(row.phone).length === 9) byPhone.set(phoneKey(row.phone), row); if (row.email) byEmail.set(row.email, row); }
  });
  if (!supabase) {
    const d = demo();
    adds.forEach(r => d.guests.push(Object.assign({ id: 'G' + rand(10), event_id: id, token: rand(10), rsvp: 'pending', rsvp_at: null, rsvp_note: '', opened_at: null, sms_status: 'none', sms_at: null, sms_ref: '', sms_error: '', email_status: 'none', email_at: null, created_at: new Date().toISOString() }, r)));
    updates.forEach(u => { const g = d.guests.find(x => x.id === u.id); if (g) Object.assign(g, u.row); });
    saveDemo(d); return { added: adds.length, updated: updates.length };
  }
  for (let i = 0; i < adds.length; i += 200) {
    const { error } = await supabase.rpc('inv_guests_add', { p_event: id, p_rows: adds.slice(i, i + 200) });
    if (error) return fail(error);
  }
  for (const u of updates) { const { error } = await supabase.rpc('inv_guests_update', { p_event: id, p_ids: [u.id], p_patch: u.row }); if (error) return fail(error); }
  return { added: adds.length, updated: updates.length };
}

export async function updateGuest(gid, patch, id = EVENT) {
  if (!supabase) { const d = demo(), g = d.guests.find(x => x.id === gid); if (g) Object.assign(g, patch); saveDemo(d); return ''; }
  const { error } = await supabase.rpc('inv_guests_update', { p_event: id, p_ids: [gid], p_patch: patch });
  return error ? clean(error) : '';
}
export async function removeGuest(gid, id = EVENT) {
  if (!supabase) { const d = demo(); d.guests = d.guests.filter(x => x.id !== gid); d.tickets = d.tickets.filter(t => t.guest_id !== gid); d.scans = d.scans.filter(s => s.guest_id !== gid); saveDemo(d); return ''; }
  const { error } = await supabase.rpc('inv_guest_remove', { p_event: id, p_id: gid });
  return error ? clean(error) : '';
}

// Emails go out by mail merge (no email service): staff mark them here. status: 'sent' | 'bounced' | 'none'.
export async function markEmails(ids, status, id = EVENT) {
  const patch = { email_status: status, email_at: status === 'none' ? null : new Date().toISOString() };
  if (!supabase) { const d = demo(); d.guests.forEach(g => { if (ids.includes(g.id)) Object.assign(g, patch); }); saveDemo(d); return ''; }
  for (let i = 0; i < ids.length; i += 200) { const { error } = await supabase.rpc('inv_guests_update', { p_event: id, p_ids: ids.slice(i, i + 200), p_patch: { email_status: status } }); if (error) return clean(error); }
  return '';
}
export async function addEmailBatch(sent, note = '', id = EVENT) {
  const n = Math.max(0, Math.round(+sent || 0));
  if (!supabase) { const d = demo(); d.batches.push({ id: d.batches.length + 1, event_id: id, sent: n, note, at: new Date().toISOString() }); saveDemo(d); return ''; }
  const { error } = await supabase.rpc('inv_email_batch_add', { p_event: id, p_sent: n, p_note: note });
  return error ? clean(error) : '';
}

export async function stats(id = EVENT) {
  if (!supabase) return statsOf(demo());
  try { const { data, error } = await supabase.rpc('inv_stats', { p_event: id }); if (error) throw error; return data; } catch (e) { return fail(e); }
}

// Every pass with its guest, for the scanner to work offline (loaded before the doors open).
export async function listTickets(id = EVENT) {
  if (!supabase) { const d = demo(); return d.tickets.map(t => { const g = d.guests.find(x => x.id === t.guest_id) || {}; return { code: t.code, kind: t.kind, guest_id: t.guest_id, full_name: g.full_name, title: g.title, branch: g.branch, category: g.category, rsvp: g.rsvp, phone: g.phone || '' }; }); }
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.rpc('inv_tickets_list', { p_event: id, p_offset: from, p_limit: 1000 });
    if (error) return fail(error);
    const rows = data || [];
    out.push(...rows.map(t => ({ code: t.code, kind: t.kind, guest_id: t.guest_id, full_name: t.full_name, title: t.title, branch: t.branch, category: t.category, rsvp: t.rsvp, phone: t.phone || '', demo: !!t.demo })));
    if (rows.length < 1000) return out;
  }
}

// One scan at a door. kind: the pass this door takes; at: when an offline scanner saw it.
// Returns {result: ok | already | wrong_pass | wrong_day | not_confirmed | unknown, full_name, title, kind, at}.
export async function scan(code, kind, at = null, device = '') {
  const c = String(code || '').trim().replace(/^TMS1:/, '');
  if (!supabase) {
    const d = demo(), t = d.tickets.find(x => x.code === c);
    if (!t) return { result: 'unknown' };
    const g = d.guests.find(x => x.id === t.guest_id), base = { full_name: g.full_name, title: g.title, kind: t.kind, branch: g.branch };
    if (g.rsvp !== 'yes') return Object.assign({ result: 'not_confirmed' }, base);
    if (kind && t.kind !== kind) return Object.assign({ result: 'wrong_pass' }, base);
    const when = at ? new Date(at) : new Date(), day = tzDay(when), p = (d.event.passes || []).find(x => x.kind === t.kind);
    if (!d.event.rehearsal && p && p.days && p.days.length && !p.days.includes(day)) return Object.assign({ result: 'wrong_day', day }, base);
    const old = d.scans.find(s => s.ticket_code === c && s.day === day); // once per day
    if (old) return Object.assign({ result: 'already', at: old.scanned_at }, base);
    const s = { ticket_code: c, guest_id: g.id, kind: t.kind, day, scanned_at: when.toISOString(), device };
    d.scans.push(s); saveDemo(d);
    return Object.assign({ result: 'ok', at: s.scanned_at, category: g.category }, base);
  }
  try { const { data, error } = await supabase.rpc('inv_scan', { p_code: c, p_kind: kind || null, p_at: at, p_device: device || '' }); if (error) throw error; return data; } catch (e) { return fail(e); }
}

// Re-entry check: is this pass's guest already in? Records no check-in.
export async function checkInside(code, device = '') {
  const c = String(code || '').trim().replace(/^TMS1:/, '');
  if (!supabase) {
    const d = demo(), t = d.tickets.find(x => x.code === c);
    if (!t) return { result: 'unknown' };
    const g = d.guests.find(x => x.id === t.guest_id), s = d.scans.filter(x => x.guest_id === g.id).sort((x, y) => String(x.scanned_at).localeCompare(String(y.scanned_at)))[0];
    const base = { full_name: g.full_name, title: g.title, branch: g.branch, kind: t.kind };
    return s ? Object.assign({ result: 'inside', at: s.scanned_at }, base) : Object.assign({ result: 'not_in', rsvp: g.rsvp }, base);
  }
  try { const { data, error } = await supabase.rpc('inv_scan_check', { p_code: c, p_device: device || '' }); if (error) throw error; return data; } catch (e) { return fail(e); }
}

// At the door: confirm a guest who never answered (staff only) and check them in at once.
export async function doorConfirm(code, kind, device = '') {
  const c = String(code || '').trim().replace(/^TMS1:/, '');
  if (!supabase) {
    const d = demo(), t = d.tickets.find(x => x.code === c);
    if (!t) return { result: 'unknown' };
    const g = d.guests.find(x => x.id === t.guest_id);
    if (g.rsvp !== 'yes') { g.rsvp = 'yes'; g.rsvp_at = new Date().toISOString(); g.rsvp_note = ((g.rsvp_note || '') + ' Confirmed at the door.').trim(); saveDemo(d); }
    return scan(c, kind, null, device);
  }
  try { const { data, error } = await supabase.rpc('inv_door_confirm', { p_code: c, p_kind: kind || null, p_device: device || '' }); if (error) throw error; return data; } catch (e) { return fail(e); }
}

export async function listScans(id = EVENT) {
  if (!supabase) return demo().scans.slice();
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.rpc('inv_scans_list', { p_event: id, p_offset: from, p_limit: 1000 });
    if (error) return fail(error);
    const rows = data || []; out.push(...rows); if (rows.length < 1000) return out;
  }
}
export async function clearScans(id = EVENT) {
  if (!supabase) { const d = demo(); const n = d.scans.length; d.scans = []; saveDemo(d); return n; }
  const { data, error } = await supabase.rpc('inv_clear_scans', { p_event: id });
  return error ? fail(error) : data;
}

export async function setPortalUser(username, password, name = '', id = EVENT) {
  if (String(password || '').length < 8) return 'Password: at least 8 characters';
  if (!supabase) { const d = demo(); d.portal = d.portal.filter(u => u.username !== username.toLowerCase()).concat({ username: username.toLowerCase(), password, name }); saveDemo(d); return ''; }
  const { error } = await supabase.rpc('inv_portal_set_user', { p_event: id, p_username: username, p_password: password, p_name: name });
  return error ? clean(error) : '';
}

// WhatsApp (approved Textify template) or a voice call-out to the given guests, through the same server function.
// opts: { dry } to check without sending; for voice { start } (false = prepare a draft call-out to start later).
export async function broadcast(channel, ids, opts = {}, id = EVENT) {
  if (!supabase) {
    if (opts.dry) return { ok: true, dry: true, would_send: ids.length };
    const d = demo(), st = channel === 'whatsapp' ? { wa_status: 'sent', wa_at: new Date().toISOString() } : { voice_status: opts.start ? 'calling' : 'prepared', voice_at: new Date().toISOString() };
    d.guests.forEach(g => { if (ids.includes(g.id) && g.phone) Object.assign(g, st); }); saveDemo(d);
    return channel === 'whatsapp' ? { ok: true, sent: ids.length, failed: 0 } : { ok: true, prepared: !opts.start, added: ids.length, failed: 0 };
  }
  try { const { data, error } = await supabase.functions.invoke('inv-sms', { body: { event: id, ids, channel, dry: !!opts.dry, start: !!opts.start } }); if (error) throw error; return data; } catch (e) { return fail(e); }
}

// Sends the invitation SMS (TMS sender) to the given guests through the inv-sms function. Returns {sent, failed, error}.
export async function sendSms(ids, id = EVENT) {
  if (!supabase) { const d = demo(); d.guests.forEach(g => { if (ids.includes(g.id) && g.phone) Object.assign(g, { sms_status: 'sent', sms_at: new Date().toISOString() }); }); saveDemo(d); return { sent: ids.length, failed: 0 }; }
  try { const { data, error } = await supabase.functions.invoke('inv-sms', { body: { event: id, ids } }); if (error) throw error; return data; } catch (e) { return fail(e); }
}
