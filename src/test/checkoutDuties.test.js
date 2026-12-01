import { describe, it, expect } from 'vitest';
import TrinityApp from '../logic/TrinityApp';
import { dayKey } from '../logic/seed';

// Nobody leaves without recording their work: check-out needs today's to-do / work and the daily report.
describe('check-out needs today\'s work and the daily report', () => {
  it('blocks check-out until both are done; check-in reminds them', () => {
    const a = new TrinityApp(); a.confirm = () => true; a.setState({ role: 'staff', company: {}, todos: [], reports: [] });
    a.liveOn = () => false;
    const k = a.me().k, today = dayKey(0);
    const inn = a.clock(k, '', { face: true, live: true });
    expect(inn.kind).toBe('in');
    expect(inn.remind).toMatch(/daily report/);
    let out = a.clock(k, '', { face: true, live: true });
    expect(out.error).toMatch(/Before you check out/);
    expect(out.duties).toMatchObject({ todo: false, report: false });
    a.addTodo('Called the client about the stand');
    out = a.clock(k, '', { face: true, live: true });
    expect(out.duties).toMatchObject({ todo: true, report: false });
    a.setState({ reports: [{ id: 'R1', by: k, at: today, kind: 'daily' }] });
    out = a.clock(k, '', { face: true, live: true });
    expect(out.kind).toBe('out');
  });
  it('Management is not held to it', () => {
    const a = new TrinityApp();
    expect(a.dayDuties(a.ROLES.ceo.k).ok).toBe(true);
  });
});
