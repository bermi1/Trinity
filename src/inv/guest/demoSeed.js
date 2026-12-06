// /i/demo opens a sample invitation when the page runs without a database (previews, design reviews).
// It is never used with Supabase: App only calls this when `supabase` is null, and the guest lives in this browser only.
import { demo, saveDemo, importGuests } from '../api';

let pending = null; // one seed at a time (React may open the page twice in development)
async function seed() {
  if (demo().guests.some(g => g.token === 'demo')) return;
  await importGuests([{ full_name: 'Jane Doe', title: 'Ms.', org: 'CRDB Bank', branch: 'Sample Branch', category: 'Branch Manager' }]);
  const d = demo(), g = d.guests[d.guests.length - 1];
  if (g) { g.token = 'demo'; saveDemo(d); }
}
export function seedDemoGuest() {
  if (!pending) pending = seed().finally(() => { pending = null; });
  return pending;
}
