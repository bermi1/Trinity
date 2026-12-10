// Door scanner: an usher finds a guest by name, checks them in, and a second try says "already in".
import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { importGuests, listGuests, answer, saveEvent, listScans, resetDemo } from '../inv/api';
import { SK } from '../inv/control/scanlogic';

vi.mock('../inv/control/Camera', () => ({ default: () => null }));
import Scanner from '../inv/control/Scanner';

it('finds a confirmed guest by name and checks them in from the search', async () => {
  localStorage.clear(); resetDemo();
  await importGuests([{ full_name: 'Neema Mushi', title: 'Ms', phone: '0712345678', branch: 'Arusha', passes: ['conference', 'cocktail'] },
    { full_name: 'Juma Kassim', title: 'Mr', phone: '0754000000', branch: 'Moshi', passes: ['conference', 'cocktail'] }]);
  const g = await listGuests();
  await answer(g.find(x => x.full_name === 'Neema Mushi').token, true);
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

  // A guest who has not confirmed shows as not confirmed.
  fireEvent.click(screen.getByRole('button', { name: 'Search name or phone' }));
  fireEvent.change(screen.getByLabelText('Name or phone number'), { target: { value: 'juma' } });
  await waitFor(() => expect(document.body.textContent).toMatch(/not confirmed|No pass found/));
});
