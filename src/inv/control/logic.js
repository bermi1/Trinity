// TMS Event Control: the pure rules behind the screens (import mapping, phone numbers, SMS, mail merge, exports),
// kept out of the components so they can be tested without a browser.
import * as XLSX from 'xlsx';
import { digits, phoneKey, inviteUrl } from '../api';

// ——— Phone numbers and emails ———
// Lists come in as 0712…, 712… (Excel drops the leading 0), 255712…, +255 712 … : one stored form, +255712345678.
export function normPhone(v) {
  const raw = String(v == null ? '' : v).trim(), d = digits(raw);
  if (!d) return { phone: '', ok: false, missing: true };
  if (d.length === 9 && /^[67]/.test(d)) return { phone: '+255' + d, ok: true };
  if (d.length === 10 && /^0[67]/.test(d)) return { phone: '+255' + d.slice(1), ok: true };
  if (d.length === 12 && /^255[67]/.test(d)) return { phone: '+' + d, ok: true };
  // Another country, written in full (+… or 00…).
  if (/^(\+|00)/.test(raw) && !/^(\+|00)255/.test(raw.replace(/\s/g, ''))) { const n = d.replace(/^00/, ''); if (n.length >= 10 && n.length <= 15) return { phone: '+' + n, ok: true }; }
  return { phone: raw, ok: false };
}
// For reading: +255 712 345 678.
export function fmtPhone(v) {
  const p = normPhone(v);
  if (!p.ok) return p.phone;
  const m = p.phone.match(/^\+255(\d{3})(\d{3})(\d{3})$/);
  return m ? '+255 ' + m[1] + ' ' + m[2] + ' ' + m[3] : p.phone;
}
export const emailOk = v => /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(String(v || '').trim());
// What is wrong with a guest's contact details (shown as flags in the list).
export function contactFlags(g) {
  const f = [], p = normPhone(g.phone);
  if (p.missing) f.push('no phone'); else if (!p.ok) f.push('check phone');
  if (!String(g.email || '').trim()) f.push('no email'); else if (!emailOk(g.email)) f.push('check email');
  return f;
}

// ——— Import (Excel / CSV) ———
export const FIELDS = [
  ['full_name', 'Full name'], ['first_name', 'First name (joined to last name)'], ['last_name', 'Last name'],
  ['title', 'Title (Mr, Dr…)'], ['phone', 'Phone'], ['email', 'Email'], ['org', 'Organisation'],
  ['branch', 'Branch'], ['zone', 'Zone / region'], ['category', 'Category / position']
];
// Header words that point to each field (lower case, letters only). Order matters: the first field to claim a column wins.
const HINTS = [
  ['email', /e?mail|baruapepe/],
  ['phone', /phone|mobile|simu|^tel|telephone|msisdn|cell|whatsapp|namba|contact/],
  ['first_name', /^(first|given|fore)(name)?$|^firstname|^jinalakwanza/],
  ['last_name', /^(last|sur|family)(name)?$|^surname|^lastname|^jinalamwisho|^jinalaukoo/],
  ['branch', /branch|tawi/],
  ['zone', /zone|region|kanda|mkoa|area/],
  ['org', /organi[sz]ation|^org$|company|institution|employer|kampuni|taasisi|^bank$/],
  ['title', /^(title|salutation|prefix|honorific|cheo)$/],
  ['category', /category|type|group|kundi|position|designation|jobtitle|role|department/],
  ['full_name', /^(full)?names?$|fullname|guestname|participant|attendee|^jina|employeename|staffname|^name/]
];
const norm = h => String(h || '').toLowerCase().replace(/[^a-z]/g, '');
// Picks a field for each column from its header. Returns {field: columnIndex}.
export function guessMap(headers) {
  const map = {}, used = new Set();
  HINTS.forEach(([field, re]) => {
    if (field in map) return;
    const i = headers.findIndex((h, j) => !used.has(j) && norm(h) && re.test(norm(h)));
    if (i >= 0) { map[field] = i; used.add(i); }
  });
  return map;
}

// Reads the first sheet (or the named one) of an uploaded Excel or CSV file into rows of cell text.
// data: ArrayBuffer (xlsx/xls) or a string (csv text).
export function readSheet(data, sheet) {
  const wb = typeof data === 'string' ? XLSX.read(data, { type: 'string', raw: true }) : XLSX.read(data, { type: 'array' });
  const name = sheet && wb.SheetNames.includes(sheet) ? sheet : wb.SheetNames[0];
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: true, defval: '' })
    // Numbers stay whole (a phone number read as 255712345678 must not become 2.55712E+11).
    .map(r => r.map(c => (typeof c === 'number' ? (Number.isInteger(c) ? String(c) : String(c)) : c instanceof Date ? c.toISOString().slice(0, 10) : String(c == null ? '' : c).trim())))
    .filter(r => r.some(c => c !== ''));
  return { sheets: wb.SheetNames, sheet: name, rows };
}
// The header row is the first of the top rows that names a guest column (lists often start with a title line).
export function findHeader(rows) {
  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const m = guessMap(rows[i]);
    if ('full_name' in m || 'first_name' in m || Object.keys(m).length >= 2) return i;
  }
  return 0;
}
// Rows of the file (after the header) as guests, with the passes chosen for this import.
export function mapRows(rows, header, map, passes) {
  const cell = (r, f) => (f in map && map[f] !== '' && map[f] != null ? String(r[map[f]] == null ? '' : r[map[f]]).trim() : '');
  return rows.slice(header + 1).map(r => {
    const name = (cell(r, 'full_name') || [cell(r, 'first_name'), cell(r, 'last_name')].filter(Boolean).join(' ')).replace(/\s+/g, ' ');
    const p = normPhone(cell(r, 'phone'));
    return { full_name: name, title: cell(r, 'title'), phone: p.phone, email: cell(r, 'email').toLowerCase(), org: cell(r, 'org'), branch: cell(r, 'branch'), zone: cell(r, 'zone'), category: cell(r, 'category'), passes: passes.slice() };
  });
}
// What an import will do before it runs: skipped rows (no name), repeats inside the file, new and already listed.
export function previewImport(rows, existing) {
  const byPhone = new Set(existing.map(g => phoneKey(g.phone)).filter(k => k.length === 9)), byEmail = new Set(existing.map(g => String(g.email || '').toLowerCase()).filter(Boolean));
  const seenP = new Set(), seenE = new Set(), out = { skipped: 0, repeated: 0, added: 0, updated: 0, flagged: 0 };
  rows.forEach(r => {
    if (r.full_name.length < 2) { out.skipped++; return; }
    const k = phoneKey(r.phone), e = r.email;
    if (contactFlags(r).some(f => f !== 'no email')) out.flagged++;
    if ((k.length === 9 && byPhone.has(k)) || (e && byEmail.has(e))) out.updated++;
    else if ((k.length === 9 && seenP.has(k)) || (e && seenE.has(e))) out.repeated++;
    else out.added++;
    if (k.length === 9) seenP.add(k); if (e) seenE.add(e);
  });
  return out;
}

// ——— SMS ———
// {name} is the guest's full name; {link} their personal link.
export const fillSms = (text, g) => String(text || '').replace(/\{name\}/g, String(g.full_name || '').trim()).replace(/\{link\}/g, inviteUrl(g.token));
const GSM = '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà';
const GSM_EXT = '^{}\\[~]|€\f';
// SMS length the way phones count it: 160 plain characters fit one SMS; longer messages are split in parts of 153.
// Any character outside the plain SMS alphabet (an emoji, a curly quote) makes it 70 per SMS (67 per part).
export function smsParts(text) {
  const s = String(text || '');
  let units = 0, unicode = false;
  for (const ch of s) { if (GSM.includes(ch)) units++; else if (GSM_EXT.includes(ch)) units += 2; else { unicode = true; break; } }
  if (unicode) { const n = [...s].length; return { chars: n, parts: n <= 70 ? 1 : Math.ceil(n / 67), unicode, limit: 70 }; }
  return { chars: units, parts: units <= 160 ? 1 : Math.ceil(units / 153), unicode, limit: 160 };
}
export const SMS_GROUPS = [
  ['unsent', 'Not yet sent'],
  ['failed', 'Failed'],
  ['pending', 'No answer yet · reminder'],
  ['selected', 'Selected in the guest list']
];
// The guests an SMS goes to, and those left out because their phone number cannot take an SMS.
export function smsRecipients(guests, group, selected = []) {
  const sel = new Set(selected);
  const pick = {
    unsent: g => g.sms_status === 'none' || !g.sms_status,
    failed: g => g.sms_status === 'failed',
    pending: g => g.rsvp === 'pending' && ['sent', 'delivered', 'queued'].includes(g.sms_status),
    selected: g => sel.has(g.id)
  }[group] || (() => false);
  const all = guests.filter(pick), to = all.filter(g => normPhone(g.phone).ok);
  return { to, skipped: all.length - to.length };
}
// The whole send: how many SMS (parts) it will cost, and the longest message (names differ in length).
export function smsPlan(text, to) {
  let parts = 0, longest = null;
  to.forEach(g => { const m = fillSms(text, g), p = smsParts(m); parts += p.parts; if (!longest || p.chars > longest.chars) longest = Object.assign({ text: m }, p); });
  return { guests: to.length, parts, longest };
}
export const batches = (ids, n = 100) => Array.from({ length: Math.ceil(ids.length / n) }, (_, i) => ids.slice(i * n, i * n + n));

// ——— Email (mail merge) ———
export const passLabels = (kinds, event) => (kinds || []).map(k => ((event && event.passes) || []).find(p => p.kind === k)).filter(Boolean).map(p => p.label).join(' + ');
// The mail-merge file: one row per guest with a usable email. onlyNew: leave out those already marked sent.
// Bounced addresses are left out (they would bounce again until the email is corrected).
export function mergeRows(guests, event, onlyNew) {
  return guests.filter(g => emailOk(g.email) && g.email_status !== 'bounced' && (!onlyNew || g.email_status !== 'sent')).map(g => ({
    id: g.id,
    row: { 'Full name': g.full_name, Title: g.title || '', Email: g.email, 'Personal link': inviteUrl(g.token), Passes: passLabels(g.passes, event), Branch: g.branch || '' }
  }));
}
// Every email address found in an uploaded report or pasted text.
export function emailsIn(text) {
  return [...new Set((String(text || '').match(/[^\s@,;:"'<>()[\]]+@[^\s@,;:"'<>()[\]]+\.[a-z]{2,}/gi) || []).map(e => e.toLowerCase()))];
}
export function emailsInRows(rows) { return emailsIn(rows.map(r => r.join(' ')).join('\n')); }
export function matchEmails(emails, guests) {
  const by = new Map(guests.filter(g => g.email).map(g => [g.email.toLowerCase(), g]));
  const matched = [], unknown = [];
  emails.forEach(e => { const g = by.get(e); if (g) matched.push(g); else unknown.push(e); });
  return { matched, unknown };
}

// ——— Status words and times ———
export const RSVP = { yes: 'Confirmed', no: 'Declined', pending: 'No answer' };
export const SMS_WORD = { none: 'Not sent', queued: 'Queued', sent: 'Sent', delivered: 'Delivered', failed: 'Failed' };
export const EMAIL_WORD = { none: 'Not sent', sent: 'Sent', bounced: 'Bounced' };
const TZ = 'Africa/Dar_es_Salaam';
export const fmtTime = at => (at ? new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: TZ }) : '');
export const fmtWhen = at => (at ? new Date(at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: TZ }) : '');
export const fmtDay = d => (d ? new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }) : '');

// ——— Downloads ———
// Check-in list of one pass on one day.
export function checkinRows(scans, guests, kind, day) {
  const by = new Map(guests.map(g => [g.id, g]));
  return scans.filter(s => s.kind === kind && String(s.day).slice(0, 10) === day).sort((a, b) => String(a.scanned_at).localeCompare(String(b.scanned_at))).map((s, i) => {
    const g = by.get(s.guest_id) || {};
    return { No: i + 1, 'Full name': g.full_name || '', Title: g.title || '', Branch: g.branch || '', Zone: g.zone || '', Phone: fmtPhone(g.phone), Time: fmtTime(s.scanned_at), Door: s.device || '' };
  });
}
// Every guest with answer, messages and a column per pass and day (time of check-in).
export function statusRows(guests, scans, event) {
  const cols = []; ((event && event.passes) || []).forEach(p => (p.days || []).forEach(d => cols.push({ kind: p.kind, day: d, name: p.label + ' · ' + fmtDay(d) })));
  const at = new Map(); scans.forEach(s => at.set(s.guest_id + '|' + s.kind + '|' + String(s.day).slice(0, 10), s.scanned_at));
  return guests.map(g => {
    const r = { 'Full name': g.full_name, Title: g.title || '', Phone: fmtPhone(g.phone), Email: g.email || '', Organisation: g.org || '', Branch: g.branch || '', Zone: g.zone || '', Category: g.category || '', Passes: passLabels(g.passes, event), Answer: RSVP[g.rsvp] || g.rsvp, Answered: fmtWhen(g.rsvp_at), 'Link opened': g.opened_at ? 'Yes' : 'No', SMS: SMS_WORD[g.sms_status] || g.sms_status, Email_status: EMAIL_WORD[g.email_status] || g.email_status, 'Personal link': inviteUrl(g.token) };
    cols.forEach(c => { r[c.name] = fmtTime(at.get(g.id + '|' + c.kind + '|' + c.day)); });
    return r;
  });
}
// A strong password for a client portal account (letters and digits without look-alikes, plus a symbol).
export function strongPassword(n = 14) {
  const abc = '23456789abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ', sym = '-_.!';
  const buf = new Uint32Array(n);
  (globalThis.crypto || window.crypto).getRandomValues(buf);
  const s = Array.from(buf, x => abc[x % abc.length]);
  s[buf[0] % n] = sym[buf[1] % sym.length];
  return s.join('');
}
