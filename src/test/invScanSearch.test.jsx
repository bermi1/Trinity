// Door scanner: an usher finds a guest by name, checks them in, and a second try says "already in".
import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { importGuests, listGuests, answer, saveEvent, listScans, resetDemo, demo, saveDemo } from '../inv/api';
import { SK, readCache } from '../inv/control/scanlogic';

vi.mock('../inv/control/Camera', () => ({ default: () => null }));
import Scanner from '../inv/control/Scanner';

it('finds guests by name and checks them in, confirming at the door if needed', async () => {
  localStorage.clear(); resetDemo();
  await importGuests([{ full_name: 'Neema Mushi', title: 'Ms', phone: '0712345678', branch: 'Arusha', passes: ['conference', 'cocktail'] },
    { full_name: 'Juma Kassim', title: 'Mr', phone: '0754000000', branch: 'Moshi', passes: ['conference', 'cocktail'] }]);
  const g = await listGuests();
  await answer(g.find(x => x.full_name === 'Neema Mushi').token, true);
  // As in the live list, a guest who never answered already has passes.
  await answer(g.find(x => x.full_name === 'Juma Kassim').token, true);
  const d = demo(); d.guests.find(x => x.full_name === 'Juma Kassim').rsvp = 'pending'; saveDemo(d);
  await saveEvent({ rehearsal: true });
  localStorage.setItem(SK.door, 'conference');

  render(<Scanner onExit={() => {}} />);
  await waitFor(() => expect(screen.getByText(/Offline copy: \d+ passes/)).toBeTruthy());
  fireEvent.click(screen.getByRole('button', { name: 'Search name or phone' }));
  fireEvent.change(screen.getByLabelText('Name or phone number'), { target: { value: 'neema' } });
  const hit = await screen.findAllByRole('button', { name: /Neema Mushi/ });
  expect(hit[0].textContent).toMatch(/Arusha/);
  expect(hit[0].textContent).not.toMatch(/not confirmed/);
  fireEvent.click(hit[0]);
  fireEvent.click(screen.getByRole('button', { name: 'Check in now' }));
  await waitFor(async () => expect((await listScans()).length).toBe(1));
  expect(screen.queryByRole('dialog', { name: 'Search guest' })).toBeNull();

  // By phone too, and a second check-in is refused as already in.
  fireEvent.click(screen.getByRole('button', { name: 'Search name or phone' }));
  fireEvent.change(screen.getByLabelText('Name or phone number'), { target: { value: '0712 345' } });
  fireEvent.click((await screen.findAllByRole('button', { name: /Neema Mushi/ }))[0]);
  fireEvent.click(screen.getByRole('button', { name: 'Check in now' }));
  await waitFor(() => expect(document.body.textContent).toMatch(/already/i));
  expect((await listScans()).length).toBe(1);

  // A guest who never confirmed: found by name, confirmed at the door and checked in.
  await new Promise(r => setTimeout(r, 3200));
  fireEvent.click(screen.getByRole('button', { name: 'Search name or phone' }));
  fireEvent.change(screen.getByLabelText('Name or phone number'), { target: { value: 'juma' } });
  const juma = await screen.findAllByRole('button', { name: /Juma Kassim/ });
  expect(juma[0].textContent).toMatch(/not confirmed/);
  fireEvent.click(juma.find(x => /Conference/.test(x.textContent)) || juma[0]);
  expect(screen.queryByRole('button', { name: 'Check in now' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Confirm and check in' }));
  await waitFor(async () => expect((await listScans()).length).toBe(2));
  expect((await listGuests()).find(x => x.full_name === 'Juma Kassim').rsvp).toBe('yes');
  expect(readCache().tickets.filter(x => x.full_name === 'Juma Kassim').every(x => x.rsvp === 'yes')).toBe(true);
}, 20000);

it('re-entry check: shows who is inside without checking anyone in', async () => {
  localStorage.clear(); resetDemo();
  await importGuests([{ full_name: 'Amina Said', title: 'Ms', phone: '0713000001', branch: 'Mwanza', passes: ['conference', 'cocktail'] },
    { full_name: 'Peter Lyimo', title: 'Mr', phone: '0713000002', branch: 'Tanga', passes: ['conference', 'cocktail'] }]);
  const g = await listGuests();
  for (const x of g) await answer(x.token, true);
  await saveEvent({ rehearsal: true });
  const { listTickets, scan } = await import('../inv/api');
  const t = await listTickets(), code = (n, k) => t.find(x => x.full_name === n && x.kind === k).code;
  expect((await scan(code('Amina Said', 'conference'), 'conference')).result).toBe('ok');
  render(<Scanner recheck onExit={() => {}} />);
  await waitFor(() => expect(screen.getByText(/Offline copy: \d+ passes/)).toBeTruthy());
  expect(document.body.textContent).toMatch(/RE-ENTRY CHECK/);
  expect(document.querySelector('.sc-page.is-recheck')).toBeTruthy();
  expect(screen.queryByText(/tap to change door/)).toBeNull();
  window.__ecScan(code('Amina Said', 'cocktail'));
  await waitFor(() => expect(document.body.textContent).toMatch(/INSIDE/));
  fireEvent.click(screen.getByRole('button', { name: /Tap for the next guest/ }));
  window.__ecScan(code('Peter Lyimo', 'conference'));
  await waitFor(() => expect(document.body.textContent).toMatch(/NOT CHECKED IN/));
  expect((await listScans()).length).toBe(1);
}, 20000);

it('re-entry link without sign-in shows the blue screen and a name search', async () => {
  const { default: Recheck } = await import('../inv/control/Recheck');
  render(<Recheck k="abc" />);
  expect(document.querySelector('.sc-page.is-recheck')).toBeTruthy();
  expect(document.body.textContent).toMatch(/RE-ENTRY CHECK/);
  fireEvent.click(screen.getByRole('button', { name: 'Search by name' }));
  expect(screen.getByLabelText('Guest name')).toBeTruthy();
});
