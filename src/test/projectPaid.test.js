import { describe, it, expect } from 'vitest';
import TrinityApp from '../logic/TrinityApp';

const app = role => { const a = new TrinityApp(); a.confirm = () => true; a.setState({ role }); return a; };

// A project's spending used to be a stored number that only store materials changed, so paying its
// requests (or paying it straight from the cash book) left it at 0. It is now worked out from the records.
describe('project paid and spent come from where the money is recorded', () => {
  const setup = () => {
    const a = app('ceo');
    a.setState({
      projects: [{ id: 'PRJ-9001', name: 'Gala', client: 'X', pm: '', st: 'on', prog: 0, val: 50, bud: 20, spent: 0, flow: 'execution', team: [] }],
      reqs: [
        { id: 'REQ-1', p: 'PRJ-9001', who: 'GM', amt: 10000000, st: 'paid', paidAmt: 8000000, paidOn: '2026-12-01', payFee: 5000, step: 6, log: [] }, // part paid
        { id: 'REQ-2', p: 'PRJ-9001', who: 'GM', amt: 400000, st: 'paid', paidAmt: 400000, paidOn: '2026-12-02', rec: { st: 'ok', spent: 365000, back: 35000 }, step: 6, log: [] },
        { id: 'REQ-3', p: 'PRJ-9001', who: 'GM', amt: 2000000, st: 'pending', step: 2, log: [] },
        { id: 'REQ-4', p: 'PRJ-9001', who: 'GM', amt: 42000000, st: 'rejected', step: 2, log: [] }, // not counted as requested
        { id: 'REQ-5', p: 'PRJ-9001', who: 'GM', amt: 3000000, st: 'rejected', cancelled: { at: '2026-11-30' }, step: 5, log: [] },
        { id: 'REQ-6', p: 'PRJ-OTHER', who: 'GM', amt: 999, st: 'paid', paidAmt: 999, paidOn: '2026-12-02', step: 6, log: [] }
      ],
      petty: { entries: [
        { id: 'PC1', p: 'PRJ-9001', dir: 'out', amt: 3000000, fee: 2000, voucher: 'PCV-1', at: '2026-12-03' }, // paid from the cash book
        { id: 'PC2', p: 'PRJ-9001', dir: 'out', amt: 777, voucher: 'PCV-2', at: '2026-12-03', void: { reason: 'x' } }, // voided
        { id: 'PC3', p: 'PRJ-9001', dir: 'out', amt: 400000, voucher: 'PCV-3', at: '2026-12-03', req: 'REQ-2' } // is REQ-2's payment: once only
      ] },
      ledger: [{ id: 'LG1', p: 'PRJ-9001', dir: 'out', amt: 100000, at: '2026-12-04' }, { id: 'LG2', p: 'PRJ-9001', dir: 'in', amt: 5000000, at: '2026-12-04' }]
    });
    return a;
  };

  it('adds up requested, paid, waiting, cash book and spent', () => {
    const M = setup().projectMoney('PRJ-9001');
    expect(M).toMatchObject({ n: 5, requested: 12400000, waiting: 2000000, paid: 8400000, paidN: 2, book: 3100000, bookN: 2, charges: 7000, back: 35000, store: 0 });
    expect(M.spent).toBe(8400000 + 3100000 + 7000 - 35000);
  });

  it('matches the Finance report spending for the project', () => {
    const a = setup(), all = a.cashEntries().filter(e => e.p === 'PRJ-9001');
    const report = all.filter(e => e.dir === 'out').reduce((x, e) => x + e.amt, 0) - all.filter(e => e.src === 'return').reduce((x, e) => x + e.amt, 0);
    expect(a.projectMoney('PRJ-9001').spent).toBe(report);
  });

  it('keeps store materials already on the project', () => {
    const a = setup();
    a.setState(x => ({ projects: x.projects.map(p => Object.assign({}, p, { spent: 1.5 })) }));
    expect(a.projectMoney('PRJ-9001').store).toBe(1500000);
    expect(a.projSpentM(a.state.projects[0])).toBeCloseTo((11472000 + 1500000) / 1e6, 6);
  });

  it('shows the real spending on the project page', () => {
    const a = setup();
    a.setState({ projectId: 'PRJ-9001' });
    const PV = a.projectVals(a.state).PV;
    expect(PV.budget.spent).toBe(a.fmtM(11472000 / 1e6));
    expect(PV.reqSum).toMatchObject({ requested: a.fmtT(12400000), paid: a.fmtT(8400000), waiting: a.fmtT(2000000), book: a.fmtT(3100000), spent: a.fmtT(11472000) });
  });
});
