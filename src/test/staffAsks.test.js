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

describe('Sick leave and salary advance for every role, with an attachment', () => {
  const roles = ['ceo', 'gm', 'clientservice', 'creative', 'operations', 'staff', 'finance', 'reception', 'store', 'production', 'pa'];
  it('every role can open Requests, and can send sick leave and an advance', () => {
    roles.forEach(r => {
      const a = app(r);
      expect(a.navFor(r).some(i => i[0] === 'requests'), r).toBe(true);
      expect(a.renderVals().SA.types.map(t => t.k)).toEqual(['leave', 'sick', 'advance']);
      expect(a.submitStaffAsk({ type: 'sick', from: '2026-12-10', to: '2026-12-11', reason: 'Flu' })).toBe('');
      expect(a.submitStaffAsk({ type: 'advance', amt: 100000, reason: 'Rent' })).toBe('');
      expect(a.sa()).toHaveLength(2);
    });
  });
  it('saves an optional attachment, checks type and size, and the GM can open it', () => {
    const a = app('reception'), gm = a.ROLES.gm.k;
    const att = { name: 'note.pdf', url: 'data:application/pdf;base64,AAA', size: 1000, mime: 'application/pdf' };
    expect(a.submitStaffAsk({ type: 'sick', from: '2026-12-10', to: '2026-12-10', reason: 'Flu', att: { ...att, name: 'x.zip', mime: 'application/zip' } })).toMatch(/photo or a PDF/);
    expect(a.submitStaffAsk({ type: 'sick', from: '2026-12-10', to: '2026-12-10', reason: 'Flu', att: { ...att, size: 6 * 1048576 } })).toMatch(/too big/);
    expect(a.submitStaffAsk({ type: 'sick', from: '2026-12-10', to: '2026-12-10', reason: 'Flu', att })).toBe('');
    expect(a.sa()[0].att).toMatchObject({ name: 'note.pdf', url: att.url });
    expect(a.state.notes.some(n => n.to === gm && /file attached/.test(n.s))).toBe(true);
    expect(a.renderVals().SA.mine[0].att.name).toBe('note.pdf');
    a.setState({ role: 'gm' });
    const row = a.renderVals().SA.todo[0];
    expect(row.att).toMatchObject({ name: 'note.pdf' });
    expect(typeof row.att.open).toBe('function');
    expect(a.submitStaffAsk({ type: 'sick', from: '2026-12-10', to: '2026-12-10', reason: 'Flu' })).toBe('');
    expect(a.sa()[0].att).toBeUndefined();
  });
});
