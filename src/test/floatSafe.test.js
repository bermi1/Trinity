// Float safeguards: one record, two sides; duplicate warning; cancel (never delete); remind to sign an invoice.
import { describe, it, expect } from 'vitest';
import TrinityApp from '../logic/TrinityApp';

const app = role => { const a = new TrinityApp(); a.confirm = () => true; a.setState({ role }); return a; };

describe('float from the boss: two sides', () => {
  it('Finance can record money the boss forgot; it counts at once and the boss confirms it', () => {
    const a = app('finance'), before = a.floatBalance();
    expect(a.receiveFloat({ amt: '4000000', note: '' })).toMatch(/how the boss gave it/);
    expect(a.receiveFloat({ amt: '4000000', note: 'Bank transfer', method: 'Bank' })).toBe('');
    expect(a.floatBalance()).toBe(before + 4000000);
    const g = a.fl().grants[0];
    expect(g.need).toBe('ceo');
    expect(a.state.notes.some(n => n.to === a.ROLES.ceo.k && /Confirm float/.test(n.t))).toBe(true);
    expect(a.confirmGrant(g.id)).toMatch(/Only the boss/);
    a.setState({ role: 'ceo' });
    expect(a.renderVals().FL.toConfirm).toHaveLength(1);
    expect(a.confirmGrant(g.id)).toBe('');
    expect(a.fl().grants[0].ok).toBeTruthy();
    expect(a.renderVals().FL.toConfirm).toHaveLength(0);
  });

  it('the same amount within a day asks first; "same one" does not save', () => {
    const a = app('ceo');
    expect(a.receiveFloat({ amt: '4000000' })).toBe('');
    const n = a.fl().grants.length;
    a.confirm = () => false;
    expect(a.receiveFloat({ amt: '4000000' })).toMatch(/already recorded/);
    expect(a.fl().grants.length).toBe(n);
    a.confirm = () => true;
    expect(a.receiveFloat({ amt: '4000000' })).toBe('');
    expect(a.fl().grants.length).toBe(n + 1);
  });

  it('Finance confirms what the boss gave, or cancels it with a reason: it stays, struck through, and stops counting', () => {
    const a = app('ceo');
    expect(a.receiveFloat({ amt: '3000000' })).toBe('');
    const g = a.fl().grants[0], bal = a.floatBalance();
    a.setState({ role: 'finance' });
    expect(a.grantsToConfirm().map(x => x.id)).toContain(g.id);
    expect(a.rejectGrant(g.id, '')).toMatch(/reason/);
    expect(a.rejectGrant(g.id, 'Not received')).toBe('');
    expect(a.fl().grants.find(x => x.id === g.id).void.reason).toBe('Not received');
    expect(a.floatBalance()).toBe(bal - 3000000);
    const line = a.floatBook().find(l => l.id === g.id);
    expect(line.void).toBe(true);
  });
});

describe('remind the signer to sign an invoice', () => {
  it('Finance reminds the boss in the app and on WhatsApp (never SMS); noted on the invoice', () => {
    const a = app('finance');
    a.setState({ invoices: [{ id: 'INV-9', no: 'INV-9', c: 'CRDB', lines: [{ item: 'Stage', n: 1, rate: 1000000, days: 1, events: 1 }], admin: 0, vat: 18, signer: 'ED', st: 'draft', payments: [] }] });
    expect(a.canRemindSign(a.state.invoices[0])).toBe(true);
    let wa = 0, sms = 0; a.waOpen = () => { wa++; return true; }; a.smsTo = () => { sms++; };
    expect(a.remindSign('INV-9')).toBe('');
    expect(wa).toBe(1); expect(sms).toBe(0);
    expect(a.state.notes.some(n => n.to === a.ROLES.ceo.k && /waiting for your signature/.test(n.t))).toBe(true);
    expect(a.remindSign('INV-9', true)).toBe('');
    expect(a.state.invoices[0].reminders).toHaveLength(2);
    a.setState({ role: 'ceo' });
    expect(a.canRemindSign(a.state.invoices[0])).toBe(false);
  });
});
