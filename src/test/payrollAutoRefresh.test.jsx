import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import PayrollPage from '../pages/custom/PayrollPage';

const v = (over = {}) => ({ PAY: Object.assign({ admin: true, emps: [], runs: [], mySlips: [], thisMonth: 'December 2026', hasThisMonth: true, prepare: () => '', missing: 0, draftSig: '', syncDrafts: vi.fn(() => '') }, over) });

describe('Payroll page', () => {
  it('refreshes out-of-date drafts as soon as it opens, once', () => {
    const p = v({ draftSig: 'PAY202612-2:luck||' });
    const r = render(<PayrollPage v={p} />);
    expect(p.PAY.syncDrafts).toHaveBeenCalledTimes(1);
    r.rerender(<PayrollPage v={p} />);
    expect(p.PAY.syncDrafts).toHaveBeenCalledTimes(1);
  });
  it('does nothing when every draft matches the pay records, or for someone who is not GM or Management', () => {
    const a = v(); render(<PayrollPage v={a} />);
    expect(a.PAY.syncDrafts).not.toHaveBeenCalled();
    const b = v({ admin: false, draftSig: 'x' }); render(<PayrollPage v={b} />);
    expect(b.PAY.syncDrafts).not.toHaveBeenCalled();
  });
});
