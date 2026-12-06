import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';

// The portal on the demo store (no database).
let db = null; // null: the demo store; a fake server only for the offline test
vi.mock('../lib/supabase', () => ({ get supabase() { return db; } }));
const api = await import('../inv/api');
const { default: App } = await import('../inv/portal/App');
const M = await import('../inv/portal/model');

const ROWS = [
  { full_name: 'Test Guest Alpha', title: 'Branch Manager', phone: '0711000001', email: 'alpha@example.com', branch: 'Arusha Main', zone: 'Northern' },
  { full_name: 'Test Guest Bravo', title: 'Branch Manager', phone: '0711000002', email: 'bravo@example.com', branch: 'Moshi', zone: 'Northern' },
  { full_name: 'Test Guest Charlie', title: 'Zonal Manager', phone: '0711000003', email: 'charlie@example.com', branch: 'Mwanza', zone: 'Lake' },
  { full_name: 'Test Guest Delta', title: 'Branch Manager', phone: '0711000004', email: 'delta@example.com', branch: 'Dodoma', zone: 'Central' },
  { full_name: 'Test Guest Echo', title: 'Branch Manager', phone: '0711000005', email: 'echo@example.com', branch: 'Mwanza', zone: 'Lake' },
  { full_name: 'Test Guest Foxtrot', title: 'Branch Manager', phone: '0711000006', email: '', branch: 'Tanga', zone: 'Coastal' }
];

// 6 invited: Alpha, Bravo, Charlie confirm; Delta declines; Echo and Foxtrot have not answered.
// Alpha and Bravo are scanned in at the conference (the demo event is in rehearsal, so any day counts).
async function seed() {
  api.resetDemo();
  await api.importGuests(ROWS);
  const tok = name => api.demo().guests.find(g => g.full_name === name).token;
  for (const n of ['Test Guest Alpha', 'Test Guest Bravo', 'Test Guest Charlie']) await api.answer(tok(n), true);
  await api.answer(tok('Test Guest Delta'), false);
  await api.addEmailBatch(5);
  const d = api.demo(), code = name => d.tickets.find(t => t.kind === 'conference' && t.guest_id === d.guests.find(g => g.full_name === name).id).code;
  expect((await api.scan(code('Test Guest Alpha'), 'conference')).result).toBe('ok');
  expect((await api.scan(code('Test Guest Bravo'), 'conference')).result).toBe('ok');
}

async function signIn(user = 'crdb', pass = 'crdb-demo-2026') {
  render(<App />);
  fireEvent.change(screen.getByLabelText('Username'), { target: { value: user } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: pass } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
}
const stat = label => within([...document.querySelectorAll('.pt-stat')].find(e => e.querySelector('.pt-stat-label').textContent.startsWith(label))).getByText(/^\d/, { selector: '.pt-stat-value' }).textContent;

beforeEach(() => { db = null; sessionStorage.clear(); window.innerWidth = 1440; });

describe('client portal', () => {
  it('says plainly when the password is wrong, and has no sign-up', async () => {
    await seed();
    await signIn('crdb', 'not-the-password');
    expect((await screen.findByRole('alert')).textContent).toMatch(/Wrong username or password/);
    expect(screen.queryByText(/sign up|create account/i)).toBeNull();
    expect(screen.getByLabelText('Password').type).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(screen.getByLabelText('Password').type).toBe('text');
  });

  it('asks for missing fields before calling the server', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Enter your username');
  });

  it('shows figures that match the seeded guests', async () => {
    await seed();
    await signIn();
    await screen.findByText('Invitations reach');
    expect(stat('Invited')).toBe('6');
    expect(stat('Emails sent')).toBe('5'); // the batch count (larger than guests marked one by one)
    expect(stat('Opened the link')).toBe('4');
    expect(stat('SMS sent')).toBe('0');
    const res = screen.getByText('Reservations').closest('section');
    const row = l => within(res).getByText(l).closest('li').textContent;
    expect(row('Confirmed')).toMatch(/Confirmed3\s*50%/);
    expect(row('Declined')).toMatch(/Declined1\s*17%/);
    expect(row('No answer yet')).toMatch(/No answer yet2\s*33%/);
    // Check-in: today's conference row shows 2 of the 3 confirmed holders.
    const today = M.dayLabel(M.tzDay());
    const check = screen.getByText('Check-in').closest('section');
    const conf = [...check.querySelectorAll('.pt-check')].find(li => li.textContent.includes('Branch Managers Conference') && li.textContent.includes(today));
    expect(conf.textContent).toMatch(/2 of 3 confirmed/);
    expect(screen.getByText(/^Updated \d\d:\d\d:\d\d$/)).toBeTruthy();
    expect(screen.getByText(/Arrivals/)).toBeTruthy();
  });

  it('searches and filters the guest list', async () => {
    await seed();
    await signIn();
    await screen.findByText('Invitations reach'); // figures loaded
    fireEvent.click(screen.getByRole('tab', { name: /Guest list/ }));
    const count = () => document.querySelector('.pt-count b').textContent;
    expect(count()).toBe('6');
    fireEvent.change(screen.getByPlaceholderText(/Search name/), { target: { value: 'mwanza' } });
    expect(count()).toBe('2');
    fireEvent.change(screen.getByPlaceholderText(/Search name/), { target: { value: '0711 000 004' } });
    expect(count()).toBe('1');
    expect(screen.getByText('Test Guest Delta')).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText(/Search name/), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /^Declined/ }));
    expect(count()).toBe('1');
    fireEvent.click(screen.getByRole('button', { name: /^Checked in/ }));
    expect(count()).toBe('2');
    fireEvent.click(screen.getByRole('button', { name: /^Not checked in/ }));
    expect(count()).toBe('1');
    expect(screen.getByText('Test Guest Charlie')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^All/ }));
    fireEvent.change(screen.getByLabelText('Zone'), { target: { value: 'Lake' } });
    expect(count()).toBe('2');
  });

  it('builds the Excel rows and file names', async () => {
    await seed();
    expect((await api.portalGuests()).signedOut).toBe(true); // no session yet
    await api.portalLogin('crdb', 'crdb-demo-2026');
    const list = await api.portalGuests(), event = api.DEMO_EVENT, day = M.tzDay();
    const full = M.fullRows(event, list);
    expect(full).toHaveLength(6);
    expect(full[0]).toMatchObject({ Name: 'Test Guest Alpha', Branch: 'Arusha Main', Answer: 'Confirmed', 'Opened link': 'Yes' });
    expect(full[0]['Checked in']).toMatch(/^Conference /);
    expect(full.find(r => r.Name === 'Test Guest Echo').Answer).toBe('No answer yet');
    const ci = M.checkinRows(event, list, 'conference', day);
    expect(ci.map(r => [r.Name, r['Checked in']])).toEqual([['Test Guest Alpha', 'Yes'], ['Test Guest Bravo', 'Yes'], ['Test Guest Charlie', 'No']]);
    expect(ci[0]['Check-in time']).toMatch(/^\d\d:\d\d$/);
    expect(ci[2]['Check-in time']).toBe('');
    expect(M.confirmedRows(event, list).map(r => r.Name)).toEqual(['Test Guest Alpha', 'Test Guest Bravo', 'Test Guest Charlie']);
    expect(M.noAnswerRows(event, list).map(r => r.Name)).toEqual(['Test Guest Echo', 'Test Guest Foxtrot']);
    expect(M.fileName(event, 'checkin', 'xlsx', 'conference', '2026-12-11')).toBe('CRDB-BMC-2026-checkin-conference-2026-12-11.xlsx');
  });

  it('works out SMS and email figures as the client sees them', () => {
    const r = M.reach({ invited: 10, sms: { sent: 6, delivered: 2, failed: 1, none: 1 }, email_batches: 3, email_marked: 7 });
    expect(r).toMatchObject({ smsSent: 8, smsDelivered: 2, smsFailed: 1, emailsSent: 7 });
    expect(M.arrivals([{ scans: [{ kind: 'conference', day: '2026-12-11', at: '2026-12-11T05:01:00Z' }, { kind: 'conference', day: '2026-12-11', at: '2026-12-11T05:14:00Z' }, { kind: 'conference', day: '2026-12-11', at: '2026-12-11T05:31:00Z' }] }], '2026-12-11').buckets.map(b => b.t + '=' + b.n))
      .toEqual(['08:00=2', '08:15=0', '08:30=1']);
  });

  it('goes back to sign-in when the session has ended', async () => {
    await seed();
    await signIn();
    await screen.findByText('Invitations reach');
    const d = api.demo(); d.sessions = {}; api.saveDemo(d); // the server forgot the session
    fireEvent.click(screen.getByRole('button', { name: 'Refresh now' }));
    expect(await screen.findByText(/Your session has ended/)).toBeTruthy();
    expect(screen.getByLabelText('Username')).toBeTruthy();
  });

  it('shows zeros with guidance before invitations go out', async () => {
    api.resetDemo();
    await signIn();
    expect(await screen.findByText('Invitations have not gone out yet')).toBeTruthy();
    expect(stat('Invited')).toBe('0');
  });

  it('keeps the last figures and says "Not updated" when the connection drops', async () => {
    let up = true;
    const stats = { invited: 12, yes: 7, no: 2, pending: 3, opened: 9, sms: { sent: 12 }, email_marked: 0, email_bounced: 0, email_batches: 10, has_email: 10, has_phone: 12, scans: [], tickets: { conference: 7, cocktail: 6 }, at: '' };
    db = { rpc: async fn => {
      if (!up) throw new Error('TypeError: Failed to fetch');
      if (fn === 'inv_portal_login') return { data: { session: 's1', name: 'CRDB Bank', event: api.DEMO_EVENT }, error: null };
      if (fn === 'inv_portal_stats') return { data: stats, error: null };
      if (fn === 'inv_portal_guests') return { data: [], error: null };
      return { data: null, error: null };
    } };
    await signIn();
    await screen.findByText('Invitations reach');
    expect(stat('Invited')).toBe('12');
    up = false;
    fireEvent.click(screen.getByRole('button', { name: 'Refresh now' }));
    expect(await screen.findByText(/Not updated · no connection/)).toBeTruthy();
    expect(stat('Invited')).toBe('12');
  });
});
