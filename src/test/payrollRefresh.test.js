import { describe, it, expect } from 'vitest';
import { payrollMethods, payrollVals, payLine } from '../logic/payroll';

// The GM's case: a December draft was made, then more pay records were added. The draft is a snapshot,
// so the new employees were not on it; refreshing the draft picks them up and keeps the deductions.
function app(role = 'gm') {
  const a = Object.assign({}, payrollMethods);
  a.state = { role, ledger: [], staff: [], payroll: { emp: { asha: { basic: 800000, allow: 100000, nssf: true, paye: true }, juma: { basic: 600000 } }, runs: [] } };
  a.setState = u => { a.state = Object.assign({}, a.state, typeof u === 'function' ? u(a.state) : u); };
  a.ROLES = { gm: { k: 'gm1' }, ceo: { k: 'ceo1' } };
  a.me = () => ({ k: a.state.role === 'ceo' ? 'ceo1' : 'gm1' });
  a.av = k => ({ n: 'Name ' + k, i: k[0], c: '#000' });
  a.now = () => '10:00'; a.fmtT = v => 'TZS ' + v; a.toasts = []; a.toast = t => a.toasts.push(t); a.remind = () => {}; a.notify = () => {};
  return a;
}
const month = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
const add = (a, k, f) => expect(a.setEmployee(k, f)).toBe('');

describe('A draft payroll picks up pay records added after it was prepared', () => {
  it('shows who is missing, and refreshing adds them while keeping deductions already entered', () => {
    const a = app();
    expect(a.prepareRun(month())).toBe('');
    const id = a.pr().runs[0].id;
    expect(a.setDeductions(id, 'juma', [{ d: 'Salary advance', amt: 50000 }])).toBe('');
    add(a, 'luck', { basic: 500000, nssf: true });
    expect(a.toasts.at(-1)).toMatch(/draft .* payroll updates with it/);
    expect(a.pr().runs[0].lines.map(l => l.k)).not.toContain('luck');
    const v = payrollVals.call(a, a.state).PAY.runs[0];
    expect(v.gaps.n).toBe(1);
    expect(v.gaps.add).toEqual(['Name luck']);
    expect(a.refreshRun(id)).toBe('');
    const run = a.pr().runs[0];
    expect(run.id).toBe(id);
    expect(run.st).toBe('draft');
    expect(run.lines.map(l => l.k).sort()).toEqual(['asha', 'juma', 'luck']);
    expect(run.lines.find(l => l.k === 'juma')).toEqual(Object.assign({ k: 'juma' }, payLine({ basic: 600000 }, [{ d: 'Salary advance', amt: 50000 }])));
    expect(payrollVals.call(a, a.state).PAY.runs[0].gaps.n).toBe(0);
  });

  it('a changed pay record or one switched off is flagged and applied on refresh', () => {
    const a = app();
    a.prepareRun(month()); const id = a.pr().runs[0].id;
    add(a, 'asha', { basic: 900000, allow: 100000, nssf: true, paye: true });
    add(a, 'juma', { basic: 600000, active: false });
    const g = a.draftGaps(a.pr().runs[0]);
    expect(g.changed).toEqual(['asha']);
    expect(g.drop).toEqual(['juma']);
    expect(a.refreshRun(id)).toBe('');
    const run = a.pr().runs[0];
    expect(run.lines.map(l => l.k)).toEqual(['asha']);
    expect(run.lines[0].basic).toBe(900000);
  });

  it('only a draft can be refreshed, and only by the GM or Management', () => {
    const a = app();
    a.prepareRun(month()); const id = a.pr().runs[0].id;
    expect(a.approveRun(id)).toBe('');
    add(a, 'luck', { basic: 500000 });
    expect(a.refreshRun(id)).toMatch(/Only a draft/);
    expect(a.pr().runs[0].lines.map(l => l.k)).not.toContain('luck');
    expect(a.draftGaps(a.pr().runs[0]).add).toEqual([]);
    const b = app('finance');
    b.state.payroll.runs = [{ id: 'PAYX', month: month(), lines: [], st: 'draft' }];
    expect(b.refreshRun('PAYX')).toMatch(/GM/);
  });

  it('refusing to refresh when kept deductions would exceed the new pay', () => {
    const a = app();
    a.prepareRun(month()); const id = a.pr().runs[0].id;
    a.setDeductions(id, 'juma', [{ d: 'Loan', amt: 500000 }]);
    add(a, 'juma', { basic: 300000 });
    expect(a.refreshRun(id)).toMatch(/more than the pay/);
    expect(a.pr().runs[0].lines.find(l => l.k === 'juma').basic).toBe(600000);
  });
});

describe('Opening payroll brings drafts up to date by itself', () => {
  it('the page values flag a stale draft, and syncing refreshes it once', () => {
    const a = app();
    expect(a.prepareRun(month())).toBe('');
    add(a, 'luck', { basic: 500000 });
    const P = payrollVals.call(a, a.state).PAY;
    expect(P.draftSig).toMatch(/luck/);
    expect(P.syncDrafts()).toBe('');
    expect(a.pr().runs[0].lines.map(l => l.k)).toContain('luck');
    expect(payrollVals.call(a, a.state).PAY.draftSig).toBe('');
  });
  it('only the GM or Management triggers it, and approved payrolls are never touched', () => {
    const a = app();
    expect(a.prepareRun(month())).toBe('');
    a.setState({ role: 'ceo' }); expect(a.approveRun(a.pr().runs[0].id)).toBe('');
    add(a, 'luck', { basic: 500000 });
    expect(payrollVals.call(a, a.state).PAY.draftSig).toBe('');
    const before = a.pr().runs[0].lines.length;
    payrollVals.call(a, a.state).PAY.syncDrafts();
    expect(a.pr().runs[0].lines.length).toBe(before);
    a.setState({ role: 'finance' });
    expect(payrollVals.call(a, a.state).PAY.draftSig).toBeUndefined();
  });
});
