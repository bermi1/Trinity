import { describe, it, expect } from 'vitest';
import TrinityApp from '../logic/TrinityApp';

const app = () => { const a = new TrinityApp(); a.confirm = () => true; a.setState({ role: 'finance', invoices: [], reqs: [], petty: { entries: [] } }); return a; };
const boss = e => e.src === 'grant';
const total = l => l.reduce((x, e) => x + e.amt, 0);

describe('float from the boss in the cash book', () => {
  it('a float Finance forgot to enter is added to the cash book automatically', () => {
    const a = app();
    a.setState({ float: { grants: [{ id: 'G1', at: '2026-12-03', amt: 5000000 }, { id: 'G2', at: '2026-12-04', amt: 5000000 }, { id: 'G3', at: '2026-12-04', time: '15:00', amt: 4000000 }] },
      ledger: [{ id: 'L1', at: '2026-12-03', dir: 'in', amt: 5000000, cat: 'Other income', party: 'received from boss' }, { id: 'L2', at: '2026-12-04', dir: 'in', amt: 5000000, cat: 'Other income', party: '' }] });
    const auto = a.cashEntries().filter(boss);
    expect(auto.map(e => [e.at, e.amt, e.dir])).toEqual([['2026-12-04', 4000000, 'in']]);
    expect(auto[0].party).toMatch(/added automatically/);
    expect(total(a.cashEntries().filter(e => e.dir === 'in'))).toBe(14000000);
  });

  it('once Finance enters it (even on another day or split), it is not counted twice', () => {
    const a = app();
    a.setState({ float: { grants: [{ id: 'G1', at: '2026-11-27', amt: 20000000 }, { id: 'G2', at: '2026-11-28', amt: 4000000 }] },
      ledger: [{ id: 'L1', at: '2026-11-29', dir: 'in', amt: 23267271, cat: 'Other income', party: 'Received from Boss' }, { id: 'L2', at: '2026-11-29', dir: 'in', amt: 732729, cat: 'Other income', party: 'Received from Boss' }] });
    expect(a.cashEntries().filter(boss)).toEqual([]);
    expect(total(a.cashEntries().filter(e => e.dir === 'in'))).toBe(24000000);
  });

  it('other money in (a client, equipment hire) does not hide a missing float', () => {
    const a = app();
    a.setState({ float: { grants: [{ id: 'G1', at: '2026-12-04', amt: 3000000 }] }, ledger: [{ id: 'L1', at: '2026-12-04', dir: 'in', amt: 1200000, cat: 'Other income', party: 'Equipment hire · Safari Mobile' }] });
    expect(a.cashEntries().filter(boss).map(e => e.amt)).toEqual([3000000]);
  });
});
