import { describe, it, expect } from 'vitest';
import { payrollMethods, payrollVals, payLine } from '../logic/payroll';
import { reportMethods } from '../logic/finance';

// A small app stand-in: state, setState and the helpers the payroll code calls.
function app(role = 'gm') {
  const a = Object.assign({}, payrollMethods, reportMethods);
  a.state = { role, ledger: [], payroll: { emp: { asha: { basic: 800000, allow: 100000, nssf: true, paye: true }, juma: { basic: 600000 } }, runs: [] } };
  a.setState = u => { a.state = Object.assign({}, a.state, typeof u === 'function' ? u(a.state) : u); };
  a.ROLES = { gm: { k: 'gm1' }, ceo: { k: 'ceo1' } };
  a.me = () => ({ k: a.state.role === 'ceo' ? 'ceo1' : 'gm1' });
  a.av = k => ({ n: k, i: k[0], c: '#000' });
  a.now = () => '10:00'; a.fmtT = v => 'TZS ' + v; a.toast = () => {}; a.remind = () => {}; a.notify = () => {}; a.log = () => {};
  a.sent = []; a.remind = (...x) => a.sent.push(x);
  a.bossFloatMissing = () => [];
  return a;
}
const month = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
const paidRun = a => {
  expect(a.prepareRun(month())).toBe('');
  const id = a.pr().runs[0].id;
  a.setState({ role: 'ceo' }); expect(a.approveRun(id)).toBe('');
  expect(a.payRun(id, 'CRDB PAY')).toBe('');
  a.setState({ role: 'gm' });
  return id;
};
const outTotal = a => a.cashEntries().filter(e => e.dir === 'out').reduce((s, e) => s + e.amt, 0);

describe('Payroll can be reversed and corrected', () => {
  it('a month cannot be prepared twice, but can once its payroll is reversed', () => {
    const a = app();
    expect(a.prepareRun(month())).toBe('');
    expect(a.prepareRun(month())).toMatch(/already exists/);
    const id = a.pr().runs[0].id;
    expect(a.reverseRun(id, '')).toMatch(/what was wrong/i);
    expect(a.reverseRun(id, 'Wrong allowance')).toBe('');
    expect(a.pr().runs.find(r => r.id === id).st).toBe('reversed');
    expect(a.prepareRun(month())).toBe('');
    const ids = a.pr().runs.map(r => r.id);
    expect(new Set(ids).size).toBe(2);
  });

  it('reversing a paid payroll voids its salary payment so the cash book balances', () => {
    const a = app(), id = paidRun(a);
    const net = a.pr().runs[0].lines.reduce((s, l) => s + l.net, 0);
    expect(outTotal(a)).toBe(net);
    expect(a.reverseRun(id, 'Juma got the wrong basic', true)).toBe('');
    const old = a.pr().runs.find(r => r.id === id);
    expect(old.st).toBe('reversed');
    expect(old.rev.was).toBe('paid');
    expect(outTotal(a)).toBe(0);
    expect(a.state.ledger.length).toBe(1);
    expect(a.state.ledger[0].void.why).toMatch(/Juma/);
    expect(a.sent.some(x => x[0] === 'ceo1' && /reversed/.test(x[1]))).toBe(true);
  });

  it('reverse and redo makes a corrected draft for the same month, keeping the deductions', () => {
    const a = app();
    expect(a.prepareRun(month())).toBe('');
    const id = a.pr().runs[0].id;
    expect(a.setDeductions(id, 'juma', [{ d: 'Salary advance', amt: 50000 }])).toBe('');
    expect(a.reverseRun(id, 'Asha allowance wrong', true)).toBe('');
    const [fix] = a.pr().runs;
    expect(fix.st).toBe('draft');
    expect(fix.month).toBe(month());
    expect(fix.fix).toBe(id);
    expect(fix.id).not.toBe(id);
    expect(fix.lines.find(l => l.k === 'juma')).toEqual(Object.assign({ k: 'juma' }, payLine({ basic: 600000 }, [{ d: 'Salary advance', amt: 50000 }])));
  });

  it('after correcting and paying again, only the corrected payment counts', () => {
    const a = app(), id = paidRun(a);
    a.reverseRun(id, 'Asha allowance should be 150,000', true);
    a.setState({ payroll: Object.assign({}, a.pr(), { emp: Object.assign({}, a.pr().emp, { asha: Object.assign({}, a.pr().emp.asha, { allow: 150000 }) }) }) });
    a.reverseRun(a.pr().runs[0].id, 'Use the new allowance', true);
    const fix = a.pr().runs[0];
    a.setState({ role: 'ceo' }); expect(a.approveRun(fix.id)).toBe('');
    expect(a.payRun(fix.id, 'CRDB PAY')).toBe('');
    const net = fix.lines.reduce((s, l) => s + l.net, 0);
    expect(outTotal(a)).toBe(net);
    expect(a.pr().runs.filter(r => r.st === 'paid').length).toBe(1);
  });

  it('a reversed payroll cannot be reversed again, and only the GM or Management can reverse', () => {
    const a = app();
    a.prepareRun(month()); const id = a.pr().runs[0].id;
    a.reverseRun(id, 'Mistake here');
    expect(a.reverseRun(id, 'Mistake again')).toMatch(/already reversed/);
    const b = app('finance');
    b.state.payroll.runs = [{ id: 'PAYX', month: month(), lines: [], st: 'draft' }];
    expect(b.reverseRun('PAYX', 'Not mine to do')).toMatch(/GM or Management/);
  });

  it('employees no longer see the payslip of a reversed payroll', () => {
    const a = app(), id = paidRun(a);
    a.me = () => ({ k: 'juma' }); a.state.role = 'staff';
    expect(payrollVals.call(a, a.state).PAY.mySlips.length).toBe(1);
    a.state.role = 'gm'; a.me = () => ({ k: 'gm1' });
    a.reverseRun(id, 'Wrong month');
    a.me = () => ({ k: 'juma' }); a.state.role = 'staff';
    expect(payrollVals.call(a, a.state).PAY.mySlips.length).toBe(0);
  });
});
