import { describe, it, expect } from 'vitest';
import TrinityApp from '../logic/TrinityApp';

const app = role => { const a = new TrinityApp(); a.confirm = () => true; a.setState({ role }); return a; };

describe('Staff leave, sick leave and salary advance', () => {
  it('leave goes to the GM; advance goes GM then Finance who pays', () => {
    const a = app('creative'), gm = a.ROLES.gm.k, me = a.me().k;
    expect(a.submitStaffAsk({ type: 'advance', amt: '', reason: 'x' })).toMatch(/amount/);
    expect(a.submitStaffAsk({ type: 'leave', from: '2026-12-10', to: '2026-12-05', reason: 'x' })).toMatch(/before/);
    expect(a.submitStaffAsk({ type: 'leave', from: '2026-12-10', to: '2026-12-12', reason: 'Family' })).toBe('');
    expect(a.submitStaffAsk({ type: 'advance', amt: 200000, reason: 'Rent' })).toBe('');
    expect(a.state.notes.some(n => n.to === gm && /Leave request/.test(n.t))).toBe(true);
    const [adv, lv] = a.sa();
    expect(a.decideStaffAsk(lv.id, true)).toMatch(/Only the GM/);
    a.setState({ role: 'gm' });
    expect(a.renderVals().SA.todo).toHaveLength(2);
    expect(a.decideStaffAsk(lv.id, false)).toBe('');
    expect(a.decideStaffAsk(adv.id, true)).toBe('');
    expect(a.sa().find(x => x.id === lv.id).st).toBe('declined');
    expect(a.state.notes.some(n => n.to === me && /Leave declined/.test(n.t))).toBe(true);
    expect(a.payStaffAsk(adv.id, 200000)).toMatch(/Only Finance/);
    a.setState({ role: 'finance' });
    const out = a.state.ledger.length;
    expect(a.payStaffAsk(adv.id, 150000)).toBe('');
    expect(a.sa().find(x => x.id === adv.id)).toMatchObject({ st: 'paid', paidAmt: 150000 });
    expect(a.state.ledger.length).toBe(out + 1);
  });
});
