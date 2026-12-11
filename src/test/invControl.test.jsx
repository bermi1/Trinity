// TMS Event Control (invitation events, staff side): import, SMS, mail merge, emails, scanner rules, rehearsal.
// Runs on the demo store (no database), which follows the same rules as the server.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import * as XLSX from 'xlsx';
import * as api from '../inv/api';
import { importGuests, listGuests, answer, getEvent, saveEvent, inviteUrl, listTickets, listScans, scan, tzDay } from '../inv/api';
import { normPhone, fmtPhone, contactFlags, guessMap, readSheet, findHeader, mapRows, previewImport, smsParts, fillSms, smsRecipients, smsPlan, batches, mergeRows, emailsIn, emailsInRows, matchEmails, checkinRows, statusRows, strongPassword } from '../inv/control/logic';
import { resultView, localDecide, cacheTickets, readCache, checkIn, syncQueue, readQueue, readSeen, makeRepeatGuard, cleanCode } from '../inv/control/scanlogic';
import { ScanResult, searchTickets } from '../inv/control/Scanner';
import { filterGuests } from '../inv/control/Guests';
import App from '../inv/control/App';

// Each test starts on the Overview tab with an empty demo store.
beforeEach(() => { history.replaceState(null, '', '/'); });

const ALL = ['conference', 'cocktail'];
const xlsxBuffer = aoa => { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), 'Guests'); return XLSX.write(wb, { type: 'array', bookType: 'xlsx' }); };
async function seed(n = 3) {
  const rows = Array.from({ length: n }, (_, i) => ({ full_name: 'Guest ' + String.fromCharCode(65 + i), title: 'Mr', phone: '07' + String(12000000 + i).padStart(8, '0'), email: 'g' + i + '@example.com', branch: 'Branch ' + i, passes: ALL }));
  await importGuests(rows);
  return listGuests();
}

describe('import from Excel / CSV', () => {
  it('normalises phone numbers and flags missing or doubtful contacts', () => {
    expect(normPhone('0712 345 678')).toEqual({ phone: '+255712345678', ok: true });
    expect(normPhone('712345678').phone).toBe('+255712345678');
    expect(normPhone(255712345678).phone).toBe('+255712345678');
    expect(normPhone('+255 (0) 712-345-678').ok).toBe(false);
    expect(normPhone('+44 7700 900123')).toEqual({ phone: '+447700900123', ok: true });
    expect(normPhone('12345').ok).toBe(false);
    expect(normPhone('').missing).toBe(true);
    expect(fmtPhone('0712345678')).toBe('+255 712 345 678');
    expect(contactFlags({ phone: '', email: 'x' })).toEqual(['no phone', 'check email']);
    expect(contactFlags({ phone: '0754000111', email: 'a@b.co' })).toEqual([]);
    expect(contactFlags({ phone: '0754', email: '' })).toEqual(['check phone', 'no email']);
  });

  it('maps columns by header (title row above, first + last name, Swahili headers) and dedupes', async () => {
    const buf = xlsxBuffer([
      ['CRDB Branch Managers Conference · invitation list'],
      ['S/N', 'Title', 'First Name', 'Surname', 'Branch Name', 'Zone', 'Mobile No.', 'Email Address', 'Position'],
      [1, 'Mr', 'Amani', 'Juma', 'Arusha Main', 'Northern', 712345678, 'AMANI@example.com', 'Branch Manager'],
      [2, 'Ms', 'Neema', 'Said', 'Moshi', 'Northern', '0754 111 222', '', 'Branch Manager'],
      [3, 'Dr', 'Baraka', 'Mollel', 'Mwanza', 'Lake', '+255 754 111 222', 'baraka@example.com', 'Zonal Manager'],
      [4, '', '', '', 'Nowhere', '', '', '', '']
    ]);
    const book = readSheet(buf);
    const h = findHeader(book.rows);
    expect(h).toBe(1);
    const map = guessMap(book.rows[h]);
    expect(map).toMatchObject({ title: 1, first_name: 2, last_name: 3, branch: 4, zone: 5, phone: 6, email: 7, category: 8 });
    const rows = mapRows(book.rows, h, map, ['conference']);
    expect(rows[0]).toMatchObject({ full_name: 'Amani Juma', title: 'Mr', phone: '+255712345678', email: 'amani@example.com', branch: 'Arusha Main', zone: 'Northern', category: 'Branch Manager', passes: ['conference'] });
    // Neema and Baraka share a phone number: the second is a repeat, the empty row skipped.
    expect(previewImport(rows, [])).toMatchObject({ added: 2, repeated: 1, skipped: 1 });
    expect(await importGuests(rows)).toEqual({ added: 2, updated: 1 });
    // The same list again (phone written differently) only updates.
    const csv = 'Full Name,Phone,E-mail,Branch\nAmani Juma,+255 712 345 678,amani@example.com,Arusha CBD\nNew Person,0765000111,,Dodoma\n';
    const b2 = readSheet(csv), m2 = guessMap(b2.rows[findHeader(b2.rows)]);
    expect(m2).toMatchObject({ full_name: 0, phone: 1, email: 2, branch: 3 });
    const r2 = mapRows(b2.rows, 0, m2, ALL);
    expect(previewImport(r2, await listGuests())).toMatchObject({ added: 1, updated: 1 });
    expect(await importGuests(r2)).toEqual({ added: 1, updated: 1 });
    const g = await listGuests();
    // Inside one file the first row with a number is kept.
    expect(g.map(x => x.full_name)).toEqual(['Amani Juma', 'Neema Said', 'New Person']);
    expect(g.find(x => x.full_name === 'Amani Juma')).toMatchObject({ branch: 'Arusha CBD', passes: ALL });
  });

  it('guesses common header spellings', () => {
    expect(guessMap(['Name', 'Phone Number', 'Email', 'Company', 'Region', 'Category'])).toEqual({ full_name: 0, phone: 1, email: 2, org: 3, zone: 4, category: 5 });
    expect(guessMap(['Jina', 'Simu', 'Tawi', 'Kanda'])).toEqual({ full_name: 0, phone: 1, branch: 2, zone: 3 });
  });
});

describe('guest list filters', () => {
  it('searches by name or phone and filters by answer and check-in', async () => {
    const g = await seed(3);
    const scans = [{ guest_id: g[1].id }];
    expect(filterGuests(g, [], 'guest b', {}).map(x => x.full_name)).toEqual(['Guest B']);
    expect(filterGuests(g, [], '12000002', {}).map(x => x.full_name)).toEqual(['Guest C']);
    expect(filterGuests(g, scans, '', { inn: 'yes' }).map(x => x.full_name)).toEqual(['Guest B']);
    expect(filterGuests(g, scans, '', { rsvp: 'pending' })).toHaveLength(3);
  });
});

describe('SMS', () => {
  it('counts characters and parts (160 per SMS, 153 per part, 70 with special characters)', () => {
    expect(smsParts('a'.repeat(160))).toMatchObject({ chars: 160, parts: 1, unicode: false });
    expect(smsParts('a'.repeat(161)).parts).toBe(2);
    expect(smsParts('a'.repeat(306)).parts).toBe(2);
    expect(smsParts('a'.repeat(307)).parts).toBe(3);
    expect(smsParts('€'.repeat(80))).toMatchObject({ chars: 160, parts: 1 });
    expect(smsParts('Karibu ’sana’')).toMatchObject({ unicode: true, parts: 1, limit: 70 });
    expect(smsParts('😀'.repeat(71)).parts).toBe(2);
  });

  it('fills {name} and {link} and chooses recipients', async () => {
    const g = await seed(4);
    const text = (await getEvent()).sms_text;
    const msg = fillSms(text, g[0]);
    expect(msg).toContain('CRDB Bank invites Guest A to');
    expect(msg).toContain(inviteUrl(g[0].token));
    expect(msg).not.toMatch(/\{name\}|\{link\}/);
    // One without a usable phone, one failed, one sent and answered.
    const list = g.map((x, i) => Object.assign({}, x, [{}, { phone: '' }, { sms_status: 'failed' }, { sms_status: 'sent' }][i]));
    expect(smsRecipients(list, 'unsent')).toMatchObject({ skipped: 1 });
    expect(smsRecipients(list, 'unsent').to.map(x => x.full_name)).toEqual(['Guest A']);
    expect(smsRecipients(list, 'failed').to.map(x => x.full_name)).toEqual(['Guest C']);
    expect(smsRecipients(list, 'pending').to.map(x => x.full_name)).toEqual(['Guest D']);
    expect(smsRecipients(list, 'selected', [g[0].id, g[1].id])).toMatchObject({ skipped: 1 });
    const plan = smsPlan(text, smsRecipients(list, 'selected', [g[0].id, g[3].id]).to);
    expect(plan.guests).toBe(2);
    expect(plan.parts).toBe(2 * smsParts(msg).parts);
    expect(batches(Array.from({ length: 250 }, (_, i) => i)).map(b => b.length)).toEqual([100, 100, 50]);
  });

  it('the SMS screen shows the count and sends in batches after a confirmation', async () => {
    await seed(3);
    render(<App />);
    fireEvent.click(await screen.findByRole('tab', { name: 'SMS' }));
    await screen.findByText(/characters ·/);
    fireEvent.click(screen.getByRole('button', { name: 'Send 3 SMS…' }));
    expect(await screen.findByText('Send 3 SMS?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Send 3 SMS now' }));
    await screen.findByText(/Done 3 of 3/);
    expect((await listGuests()).every(x => x.sms_status === 'sent')).toBe(true);
  });
});

describe('email mail merge', () => {
  it('exports one row per guest with a usable email, and the not-yet-sent option', async () => {
    const g = await seed(3);
    const ev = await getEvent();
    const list = g.map((x, i) => Object.assign({}, x, [{}, { email: 'bad' }, { email_status: 'sent' }][i]));
    const all = mergeRows(list, ev, false);
    expect(all.map(r => r.row['Full name'])).toEqual(['Guest A', 'Guest C']);
    expect(all[0].row).toEqual({ 'Full name': 'Guest A', Title: 'Mr', Email: 'g0@example.com', 'Personal link': inviteUrl(g[0].token), Passes: 'Branch Managers Conference + Cocktail Party', Branch: 'Branch 0' });
    expect(mergeRows(list, ev, true).map(r => r.id)).toEqual([g[0].id]);
    expect(mergeRows([Object.assign({}, g[0], { email_status: 'bounced' })], ev, false)).toEqual([]);
  });

  it('marks emails as sent from an uploaded list or report', async () => {
    const g = await seed(3);
    const report = readSheet(xlsxBuffer([['Recipient', 'Status'], ['Guest A <G0@example.com>', 'Sent'], ['g2@example.com', 'Sent'], ['stranger@other.org', 'Sent']]));
    const found = matchEmails(emailsInRows(report.rows), g);
    expect(found.matched.map(x => x.full_name)).toEqual(['Guest A', 'Guest C']);
    expect(found.unknown).toEqual(['stranger@other.org']);
    expect(emailsIn('Delivery failed: g1@example.com; and g1@example.com.')).toEqual(['g1@example.com']);
    await api.markEmails(found.matched.map(x => x.id), 'sent');
    await api.markEmails([g[1].id], 'bounced');
    const after = await listGuests();
    expect(after.map(x => x.email_status)).toEqual(['sent', 'bounced', 'sent']);
    expect(await api.stats()).toMatchObject({ email_marked: 2, email_bounced: 1 });
  });
});

describe('door scanner', () => {
  const ev = { passes: [{ kind: 'conference', label: 'Branch Managers Conference', sub: 'Main Hall', days: ['2026-12-11', '2026-12-12'] }, { kind: 'cocktail', label: 'Cocktail Party', sub: 'The Hub', days: ['2026-12-12'] }] };

  it('shows each server result clearly', () => {
    const who = { full_name: 'Amani Juma', title: 'Mr', branch: 'Arusha Main' };
    expect(resultView(Object.assign({ result: 'ok', kind: 'conference' }, who), ev)).toMatchObject({ tone: 'ok', head: 'WELCOME', name: 'Mr Amani Juma', sub: 'Arusha Main' });
    const already = resultView(Object.assign({ result: 'already', kind: 'conference', at: '2026-12-11T06:14:00Z' }, who), ev);
    expect(already).toMatchObject({ tone: 'warn', head: 'ALREADY CHECKED IN' });
    expect(already.sub).toBe('First check-in today at 09:14');
    expect(resultView(Object.assign({ result: 'wrong_pass', kind: 'cocktail' }, who), ev)).toMatchObject({ tone: 'bad', sub: 'This is a Cocktail Party pass' });
    expect(resultView(Object.assign({ result: 'wrong_day', kind: 'cocktail' }, who), ev).sub).toBe('This pass is for Sat 12 Dec');
    expect(resultView(Object.assign({ result: 'not_confirmed', kind: 'conference' }, who), ev)).toMatchObject({ tone: 'bad', head: 'NOT CONFIRMED' });
    expect(resultView({ result: 'unknown' }, ev)).toMatchObject({ tone: 'bad', head: 'UNKNOWN PASS', name: '' });
    expect(resultView({ result: 'error', error: 'No connection' }, ev)).toMatchObject({ tone: 'bad', sub: 'No connection' });
    render(<ScanResult r={Object.assign({ result: 'ok', kind: 'conference' }, who)} event={ev} onNext={() => {}} />);
    expect(screen.getByText('WELCOME')).toBeTruthy();
    expect(screen.getByText('Mr Amani Juma')).toBeTruthy();
    expect(cleanCode(' TMS1:abc ')).toBe('abc');
    const guard = makeRepeatGuard(3000);
    expect([guard('A', 0), guard('A', 1000), guard('B', 1500), guard('A', 2000), guard('A', 5100)]).toEqual([true, false, true, true, true]);
  });

  it('decides offline from the downloaded passes for every result, queues and syncs later', async () => {
    const g = await seed(3);
    const tok = x => x.token;
    await answer(tok(g[0]), true); await answer(tok(g[1]), true); await answer(tok(g[2]), false);
    await saveEvent({ rehearsal: false });
    const t = await listTickets();
    const code = (i, k) => t.find(x => x.guest_id === g[i].id && x.kind === k).code;
    // Guest B already came in on day 1 (on the server, before the download).
    expect((await scan(code(1, 'conference'), 'conference', '2026-12-10T07:00:00Z')).result).toBe('ok');
    const cache = cacheTickets(t, await listScans(), await getEvent(), { [g[0].id]: '+255712000000' });
    expect(readCache().tickets).toHaveLength(t.length);
    const day1 = '2026-12-10T08:00:00Z';
    expect(localDecide('nope', 'conference', day1, cache).result).toBe('unknown');
    expect(localDecide(code(1, 'conference'), 'conference', day1, cache)).toMatchObject({ result: 'already', at: '2026-12-10T07:00:00.000Z', full_name: 'Guest B' });
    // Day 2: the same conference pass checks in again, once (offline and on the server).
    const day2 = '2026-12-11T06:00:00Z';
    expect(localDecide(code(1, 'conference'), 'conference', day2, cache).result).toBe('ok');
    expect(localDecide(code(1, 'conference'), 'conference', day2, cache).result).toBe('already');
    expect((await scan(code(1, 'conference'), 'conference', day2)).result).toBe('ok');
    expect((await scan(code(1, 'conference'), 'conference', day2)).result).toBe('already');
    expect(localDecide(code(0, 'cocktail'), 'conference', day1, cache)).toMatchObject({ result: 'wrong_pass', kind: 'cocktail' });
    expect(localDecide(code(0, 'cocktail'), 'cocktail', day1, cache).result).toBe('wrong_day');
    expect(localDecide(code(0, 'conference'), 'conference', '2026-12-12T08:00:00Z', cache).result).toBe('wrong_day');
    expect(localDecide(code(0, 'conference'), 'conference', day1, cache)).toMatchObject({ result: 'ok', full_name: 'Guest A', branch: 'Branch 0' });
    expect(localDecide(code(0, 'conference'), 'conference', day1, cache).result).toBe('already');
    expect(searchTickets(cache.tickets, '712000000', 'conference').map(x => x.full_name)).toEqual(['Guest A', 'Guest A']);
    expect(searchTickets(cache.tickets, 'guest b', 'cocktail')[0].kind).toBe('cocktail');

    // No connection: checkIn decides here and queues the scan with its time.
    const down = vi.fn(async () => ({ error: 'No connection · check the internet and try again' }));
    const now = () => new Date('2026-12-11T07:30:00Z');
    const r1 = await checkIn('TMS1:' + code(1, 'cocktail'), 'cocktail', 'Cocktail entrance · t1', { scan: down, now });
    expect(r1).toMatchObject({ result: 'ok', offline: true, full_name: 'Guest B' });
    expect(await checkIn(code(1, 'cocktail'), 'cocktail', 'x', { scan: down, now })).toMatchObject({ result: 'already', offline: true });
    // A guest who declined has passes? No: declined guests get no passes, so the code is unknown here.
    expect((await checkIn('zzz', 'cocktail', 'x', { scan: down, now })).result).toBe('unknown');
    // Phone reports offline: the server is not even tried.
    const never = vi.fn();
    expect(await checkIn(code(0, 'cocktail'), 'cocktail', 'x', { scan: never, now, online: false })).toMatchObject({ result: 'ok', offline: true });
    expect(never).not.toHaveBeenCalled();
    expect(readQueue().map(q => q.at)).toEqual(['2026-12-11T07:30:00.000Z', '2026-12-11T07:30:00.000Z']);

    // Still offline: nothing leaves the queue.
    expect(await syncQueue(down)).toMatchObject({ sent: 0, left: 2 });
    // Back online: sent with their scan times, then the queue is empty.
    const res = await syncQueue(scan);
    expect(res).toMatchObject({ sent: 2, left: 0 });
    expect(res.answers.map(a => a.result)).toEqual(['ok', 'ok']);
    const onServer = (await listScans()).filter(s => s.kind === 'cocktail');
    expect(onServer.map(s => s.scanned_at)).toEqual(['2026-12-11T07:30:00.000Z', '2026-12-11T07:30:00.000Z']);
    expect(readSeen()['2026-12-11']).toBeTruthy();
  });

  it('online results come from the server and are remembered for offline', async () => {
    const g = await seed(1);
    await answer(g[0].token, true);
    await saveEvent({ rehearsal: true });
    const c = (await listTickets()).find(x => x.kind === 'conference').code;
    const r = await checkIn('TMS1:' + c, 'conference', 'x', { scan });
    expect(r).toMatchObject({ result: 'ok', full_name: 'Guest A' });
    expect(r.offline).toBeUndefined();
    expect(Object.keys(readSeen()[tzDay()])).toContain(c);
    expect((await checkIn(c, 'conference', 'x', { scan })).result).toBe('already');
    expect(readQueue()).toEqual([]);
  });
});

describe('overview and settings', () => {
  it('rehearsal mode can be turned off, removing the banner', async () => {
    await saveEvent({ rehearsal: true });
    render(<App />);
    expect((await screen.findAllByText(/scans accepted on any day · turn off before the doors open/)).length).toBeGreaterThan(0);
    const sw = screen.getByRole('switch', { name: /Rehearsal mode on/ });
    fireEvent.click(sw);
    await waitFor(() => expect(screen.queryAllByText(/scans accepted on any day/)).toHaveLength(0));
    expect((await getEvent()).rehearsal).toBe(false);
    fireEvent.click(screen.getByRole('switch', { name: /Rehearsal mode off/ }));
    await waitFor(() => expect(screen.queryAllByText(/scans accepted on any day/).length).toBeGreaterThan(0));
    expect((await getEvent()).rehearsal).toBe(true);
  });

  it('downloads lists and makes strong portal passwords', async () => {
    const g = await seed(2);
    await answer(g[0].token, true); await saveEvent({ rehearsal: true });
    await scan((await listTickets())[0].code, 'conference', '2026-12-10T06:05:00Z', 'Conference entrance · t1');
    const s = await listScans(), ev = await getEvent();
    expect(checkinRows(s, g, 'conference', '2026-12-10')).toEqual([{ No: 1, 'Full name': 'Guest A', Title: 'Mr', Branch: 'Branch 0', Zone: '', Phone: '+255 712 000 000', Time: '09:05', Door: 'Conference entrance · t1' }]);
    const st = statusRows(await listGuests(), s, ev);
    expect(st[0]).toMatchObject({ 'Full name': 'Guest A', Answer: 'Confirmed', 'Branch Managers Conference · Thu 10 Dec': '09:05', 'Cocktail Party · Fri 11 Dec': '' });
    const p = strongPassword();
    expect(p).toHaveLength(14);
    expect(p).toMatch(/[-_.!]/);
    expect(strongPassword()).not.toBe(p);
  });
});

describe('WhatsApp and voice broadcast', () => {
  it('picks recipients and reads each guest name in the voice message', async () => {
    const { bcRecipients, fillVoice } = await import('../inv/control/Broadcast');
    const gs = [{ id: 'a', full_name: 'Guest A', phone: '0712345678', rsvp: 'pending' }, { id: 'b', full_name: 'Guest B', phone: '', rsvp: 'pending' }, { id: 'c', full_name: 'Guest C', phone: '0713345678', rsvp: 'yes' }];
    expect(bcRecipients(gs, 'pending').to.map(g => g.id)).toEqual(['a']);
    expect(bcRecipients(gs, 'pending').skipped).toBe(1);
    expect(bcRecipients(gs, 'yes').to.map(g => g.id)).toEqual(['c']);
    const { VOICE_EN, VOICE_SW } = await import('../inv/api');
    expect(fillVoice(VOICE_EN, gs[0], 'Neema Mushi')).toMatch(/^Hello Guest A\. This is Neema Mushi from CRDB Bank/);
    expect(fillVoice(VOICE_SW, gs[0], 'Neema Mushi')).toMatch(/^Habari Guest A\. Mimi ni Neema Mushi kutoka CRDB Bank/);
    expect(VOICE_EN.length).toBeLessThanOrEqual(500); expect(VOICE_SW.length).toBeLessThanOrEqual(500);
  });
});

describe('Demo pass (offline scanner)', () => {
  it('is welcomed on every scan, any day, and never remembered as checked in', () => {
    const cache = { event: { rehearsal: false, passes: [{ kind: 'conference', days: ['2026-12-10'] }] }, tickets: [{ code: 'DEMO1', kind: 'conference', full_name: 'Bernard', rsvp: 'pending', demo: true }] };
    for (const at of ['2026-12-09T08:00:00Z', '2026-12-09T08:01:00Z', '2026-12-12T08:00:00Z']) expect(localDecide('DEMO1', 'conference', at, cache)).toMatchObject({ result: 'ok', demo: true });
    expect(Object.values(readSeen()).some(d => d && d.DEMO1)).toBe(false);
    expect(localDecide('DEMO1', 'cocktail', '2026-12-09T08:00:00Z', cache).result).not.toBe('ok');
  });
});
