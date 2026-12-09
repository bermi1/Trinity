import { describe, it, expect } from 'vitest';
import TrinityApp from '../logic/TrinityApp';

const app = role => { const a = new TrinityApp(); a.confirm = () => true; a.setState({ role }); return a; };

describe('Deleting a money request before approval', () => {
  it('the requester can delete a request nobody has approved yet', () => {
    const a = app('finance'), me = a.me().k;
    const r = { id: 'RQTEST1', who: me, amt: 50000, st: 'pending', step: 1, log: ['09:00'], purpose: 'Sent by mistake' };
    a.setState({ reqs: [r, ...a.state.reqs] });
    expect(a.deleteReq('RQTEST1')).toBe('');
    expect(a.state.reqs.some(x => x.id === 'RQTEST1')).toBe(false);
  });
  it('cannot delete once someone approved, nor someone else\'s request', () => {
    const a = app('finance'), me = a.me().k;
    a.setState({ reqs: [{ id: 'RQT2', who: me, amt: 1, st: 'pending', step: 2, log: ['09:00', '10:00'], purpose: 'x' }, { id: 'RQT3', who: 'ZZ', amt: 1, st: 'pending', step: 1, log: ['09:00'], purpose: 'x' }, ...a.state.reqs] });
    expect(a.deleteReq('RQT2')).toMatch(/already been approved/);
    expect(a.deleteReq('RQT3')).toMatch(/Only the person/);
    expect(a.state.reqs.some(x => x.id === 'RQT2')).toBe(true);
  });
});
