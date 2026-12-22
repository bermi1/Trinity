import { describe, it, expect } from 'vitest';
import TrinityApp from '../logic/TrinityApp';
import { dayKey } from '../logic/seed';

// A check-in that does not go through on someone's phone is kept (who, when, which step, the message, how far
// from the office), and the GM sees today's on Staff attendance, with who has no face or fingerprint set up.
describe('check-in problems are recorded and shown to the GM', () => {
  const app = role => { const a = new TrinityApp(); a.confirm = () => true; a.setState({ role, company: {}, checkFails: [], faces: [] }); return a; };

  it('keeps a failed check-in with its step, message and distance', () => {
    const a = app('staff'), k = a.me().k;
    a.myCheckinVals(a.state).CHK.fail({ how: 'face', step: 'location', msg: 'You are 420 m from Office.', dist: 419.6, acc: 35 });
    const f = a.state.checkFails[0];
    expect(f).toMatchObject({ k, date: dayKey(0), how: 'face', step: 'location', msg: 'You are 420 m from Office.', dist: 420, acc: 35 });
    expect(f.id).toMatch(/^CF/);
  });

  it('ignores an empty note and keeps at most 300', () => {
    const a = app('staff');
    a.noteCheckFail({ step: 'face' });
    expect(a.state.checkFails).toEqual([]);
    a.setState({ checkFails: Array.from({ length: 300 }, (_, i) => ({ id: 'CF' + i, k: 'X', date: '2026-01-01', time: '09:00', msg: 'x' })) });
    a.noteCheckFail({ how: 'finger', step: 'finger', msg: 'Fingerprint not recognised' });
    expect(a.state.checkFails).toHaveLength(300);
    expect(a.state.checkFails[0].how).toBe('finger');
  });

  it('the GM sees today\'s problems and who has nothing set up', () => {
    const a = app('gm');
    const staff = a.state.staff || [];
    const someone = staff[0] ? staff[0].k : a.ROLES.gm.k;
    a.setState({ checkFails: [
      { id: 'CF1', k: someone, date: dayKey(0), time: '08:40', how: 'face', step: 'face', msg: 'Face did not match.', dist: null, acc: null },
      { id: 'CF2', k: someone, date: dayKey(0), time: '08:45', how: 'face', step: 'location', msg: 'You are 1.2 km from Office.', dist: 1200, acc: 40 },
      { id: 'CF0', k: someone, date: '2020-01-01', time: '08:00', how: 'face', step: 'face', msg: 'old', dist: null, acc: null }
    ], faces: [{ k: someone, ds: [[0.1]] }] });
    const A = a.attendanceVals(a.state).ATT;
    expect(A.fails.map(f => f.id)).toEqual(['CF2', 'CF1']);
    expect(A.fails[0]).toMatchObject({ step: 'Location', how: 'Face', place: '1.2 km from the office (±40 m)' });
    expect(A.notSetUp).not.toContain(a.av(someone).n);
    expect(A.notSetUp.length).toBe(A.people.length - 1);
  });

  it('staff who cannot see attendance get nothing', () => {
    const a = app('staff');
    const A = a.attendanceVals(a.state).ATT;
    if (A) { expect(A.fails).toEqual([]); expect(A.notSetUp).toEqual([]); }
  });
});
