// The guest invitation page (/i/<token>) on the demo store (no Supabase in tests).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

// openInvite can be told to act as if the phone had no connection.
let offline = false;
vi.mock('../inv/api', async orig => {
  const real = await orig();
  return { ...real, openInvite: t => (offline ? Promise.resolve({ error: 'No connection · check the internet and try again' }) : real.openInvite(t)) };
});
const api = await import('../inv/api');
const { default: App, tokenFromPath } = await import('../inv/guest/App');
const { daysText, placeLines, passesOf } = await import('../inv/guest/format');
const { icsText } = await import('../inv/guest/calendar');

async function seed(row = {}) {
  api.resetDemo();
  await api.importGuests([{ full_name: 'Test Guest', title: 'Mr.', org: 'Sample Org', branch: 'Sample Branch', ...row }]);
  return api.demo().guests[0].token;
}
const guest = () => api.demo().guests[0];
const qrs = () => screen.findAllByRole('img', { name: /QR code for your/ });

beforeEach(() => { offline = false; window.scrollTo = () => {}; });

describe('guest invitation page', () => {
  it('reads the token from the link', () => {
    expect(tokenFromPath('/i/Ab3dE5gH7k')).toBe('Ab3dE5gH7k');
    expect(tokenFromPath('/i/Ab3dE5gH7k/')).toBe('Ab3dE5gH7k');
  });

  it('says a wrong link is not valid, without error codes', async () => {
    await seed();
    render(<App token="zzzzzzzzzz" />);
    expect(await screen.findByText('This invitation link is not valid')).toBeTruthy();
    expect(screen.getByText(/SMS or email/)).toBeTruthy();
    expect(screen.queryByText(/not found|error/i)).toBeNull();
  });

  it('shows the invitation, confirms, and reveals the passes with their QR codes', async () => {
    const token = await seed();
    render(<App token={token} />);
    expect(await screen.findByText('Karibu')).toBeTruthy();
    expect(screen.getByText('Mr. Test Guest')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Branch Managers Conference 2026' })).toBeTruthy();
    // Each part of the event, from the data.
    expect(screen.getByText('Branch Managers Conference')).toBeTruthy();
    expect(screen.getByText('Cocktail Party')).toBeTruthy();
    expect(screen.getByText('Thu 10 – Fri 11 December 2026')).toBeTruthy();
    expect(guest().rsvp).toBe('pending');

    fireEvent.click(screen.getByRole('button', { name: /Confirm attendance/ }));
    expect(await screen.findByText('Asante!')).toBeTruthy();
    const imgs = await qrs();
    expect(imgs).toHaveLength(2);
    imgs.forEach(i => expect(i.getAttribute('src')).toMatch(/^data:image\/svg\+xml/));
    expect(screen.getAllByRole('button', { name: /Save pass/ })).toHaveLength(2);
    expect(screen.getByRole('button', { name: /Save all as PDF/ })).toBeTruthy();
    expect(screen.getByText(/it is scanned at each entrance/)).toBeTruthy();
    expect(guest().rsvp).toBe('yes');
    expect(api.demo().tickets.filter(t => t.guest_id === guest().id)).toHaveLength(2);
    // Each pass shows its own code.
    api.demo().tickets.forEach(t => expect(screen.getByText(t.code.match(/.{1,4}/g).join(' '))).toBeTruthy());
  });

  it('declines with a note, then lets the guest change the answer', async () => {
    const token = await seed();
    render(<App token={token} />);
    fireEvent.click(await screen.findByRole('button', { name: /Unable to attend/ }));
    fireEvent.change(screen.getByLabelText(/short note/), { target: { value: 'On leave that week' } });
    fireEvent.click(screen.getByRole('button', { name: /I cannot attend/ }));
    expect(await screen.findByText(/We will miss you/)).toBeTruthy();
    expect(guest().rsvp).toBe('no');
    expect(guest().rsvp_note).toBe('On leave that week');
    expect(screen.queryAllByRole('img', { name: /QR code/ })).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: /I can attend after all/ }));
    expect(await qrs()).toHaveLength(2);
    expect(guest().rsvp).toBe('yes');
  });

  it('reopens on the passes after a yes, and on "we will miss you" after a no', async () => {
    const token = await seed();
    await api.answer(token, true);
    const { unmount } = render(<App token={token} />);
    expect(await screen.findByText('Karibu tena')).toBeTruthy();
    expect(await qrs()).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /Confirm attendance/ })).toBeNull();
    unmount();

    await api.answer(token, false, '');
    render(<App token={token} />);
    expect(await screen.findByText(/We will miss you/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /I can attend after all/ })).toBeTruthy();
  });

  it('says reservations are closed when the event is closed (passes stay available)', async () => {
    const token = await seed();
    const d = api.demo(); d.event = { ...d.event, open: false }; api.saveDemo(d);
    const { unmount } = render(<App token={token} />);
    expect(await screen.findByText('Reservations are closed')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Confirm attendance/ })).toBeNull();
    unmount();

    // A guest who confirmed before the close still has their passes.
    const d2 = api.demo(); d2.event.open = true; api.saveDemo(d2); await api.answer(token, true);
    const d3 = api.demo(); d3.event.open = false; api.saveDemo(d3);
    render(<App token={token} />);
    expect(await qrs()).toHaveLength(2);
    expect(screen.queryByText(/Plans changed/)).toBeNull();
  });

  it('shows a no-connection message with a retry that opens the invitation', async () => {
    const token = await seed();
    offline = true;
    render(<App token={token} />);
    expect(await screen.findByText('No connection')).toBeTruthy();
    offline = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Karibu')).toBeTruthy();
  });

  it('renders every pass from the data (a third pass added later) and only the passes the guest holds', async () => {
    api.resetDemo();
    const d = api.demo();
    d.event = { ...d.event, passes: d.event.passes.concat({ kind: 'gala', label: 'Gala Dinner', sub: 'Garden', venue: 'Sample Venue', days: ['2026-12-13'], time: '19:00' }) };
    api.saveDemo(d);
    await api.importGuests([{ full_name: 'Test Guest' }, { full_name: 'Other Guest', phone: '0700000001', passes: ['conference'] }]);
    const [a, b] = api.demo().guests;
    const { unmount } = render(<App token={a.token} />);
    fireEvent.click(await screen.findByRole('button', { name: /Confirm attendance/ }));
    expect(await qrs()).toHaveLength(3);
    expect(screen.getAllByText('Gala Dinner').length).toBeGreaterThan(0);
    unmount();

    render(<App token={b.token} />);
    expect(await screen.findByText('Karibu')).toBeTruthy();
    expect(screen.queryByText('Cocktail Party')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Confirm attendance/ }));
    expect(await qrs()).toHaveLength(1);
    await waitFor(() => expect(screen.getByRole('button', { name: /Save as PDF/ })).toBeTruthy());
  });
});

describe('guest page helpers', () => {
  it('writes dates and places clearly', () => {
    expect(daysText(['2026-12-12', '2026-12-11'])).toBe('Fri 11 – Sat 12 December 2026');
    expect(daysText(['2026-12-12'])).toBe('Sat 12 December 2026');
    expect(daysText([])).toBe('');
    expect(placeLines({ sub: 'The Hub', venue: 'The Hub, Arusha' })).toEqual(['The Hub, Arusha']);
    expect(placeLines({ sub: 'Main Hall', venue: 'Mt. Meru Hotel' })).toEqual(['Main Hall', 'Mt. Meru Hotel']);
  });

  it('makes a calendar file with an all-day entry per pass', () => {
    const data = { event: api.DEMO_EVENT, tickets: [{ kind: 'cocktail', code: 'c1' }, { kind: 'conference', code: 'c2' }] };
    const items = passesOf(data);
    expect(items.map(i => i.kind)).toEqual(['conference', 'cocktail']);
    const ics = icsText(api.DEMO_EVENT, items);
    expect(ics).toMatch(/DTSTART;VALUE=DATE:20261210\r\nDTEND;VALUE=DATE:20261212/);
    expect(ics).toMatch(/DTSTART;VALUE=DATE:20261211\r\nDTEND;VALUE=DATE:20261212/);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
  });
});

describe('links of an archived event', () => {
  it('an old CRDB BMC 2026 link says the event has ended, not that the link is wrong', async () => {
    window.history.pushState({}, '', '/bmc26/Ab3dE5gH7k');
    try {
      render(<App token="Ab3dE5gH7k" />);
      expect(await screen.findByText('This event has ended')).toBeTruthy();
      expect(screen.getByText(/CRDB Bank Branch Managers Conference 2026/)).toBeTruthy();
    } finally { window.history.pushState({}, '', '/'); }
  });
});
