import { describe, it, expect } from 'vitest';
import TrinityApp from '../logic/TrinityApp';

const app = role => { const a = new TrinityApp(); a.setState({ role }); return a; };

describe('reception visitor for Management / GM / PA', () => {
  it('offers Management as a host group', () => {
    const a = app('reception');
    const m = a.officeVals(a.state).RD.offices.find(o => o.v === 'mgmt');
    expect(m.people.map(p => p.v)).toEqual(['GN', 'DK', 'UK']);
  });
  it('notifies the host and records their reply', () => {
    const a = app('reception');
    expect(a.checkIn({ name: 'Jane Doe', co: 'Acme', dept: 'mgmt' })).toMatch(/Choose/);
    expect(a.checkIn({ name: 'Jane Doe', co: 'Acme', dept: 'mgmt', host: 'GN' })).toBe('');
    expect(a.state.notes[0]).toMatchObject({ to: 'GN', go: 'reception' });
    expect(a.state.notes[0].t).toBe('You have a visitor waiting: Jane Doe (Acme) at reception');
    const id = a.state.visitors[0].id;
    a.setState({ role: 'gm' });
    a.hostReply(id, 'letin');
    expect(a.state.visitors[0].resp).toBe('letin');
  });
});
