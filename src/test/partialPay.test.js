import { describe, it, expect } from 'vitest';
import TrinityApp from '../logic/TrinityApp';

const app = role => { const a = new TrinityApp(); a.confirm = () => true; a.setState({ role }); return a; };

describe('paying less than was requested', () => {
  it('keeps the reason, tells the requester and shows "Paid X of Y"', () => {
    const a = app('finance'); const told = [];
    a.remind = (...x) => told.push(x);
    const r = { id: 'REQ-0901', who: 'GM', amt: 2000000, st: 'approved', step: 5, log: [], cat: 'Transport', pay: { by: 'Cash' } };
    a.setState({ reqs: [r], staff: [{ k: 'GM', fl: 0 }] });
    expect(a.payReq(r, '1200000', '', { method: 'Cash', why: 'Management cut to 1.2M' })).toBe('');
    const q = a.state.reqs[0];
    expect(q).toMatchObject({ st: 'paid', paidAmt: 1200000, payShort: 'Management cut to 1.2M' });
    expect(told[0][4]).toMatch(/Part of .*2,000,000.*Management cut to 1\.2M/);
    expect(a.cashEntries().filter(e => e.ref.includes('REQ-0901')).map(e => e.amt)).toEqual([1200000]);
  });

  it('a full payment keeps no reason', () => {
    const a = app('finance');
    const r = { id: 'REQ-0902', who: 'GM', amt: 500000, st: 'approved', step: 5, log: [], cat: 'Transport', pay: { by: 'Cash' } };
    a.setState({ reqs: [r], staff: [{ k: 'GM', fl: 0 }] });
    expect(a.payReq(r, '500000', '', { why: 'x' })).toBe('');
    expect(a.state.reqs[0].payShort).toBeUndefined();
  });
});
