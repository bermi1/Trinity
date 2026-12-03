import { describe, it, expect } from 'vitest';
import TrinityApp from '../logic/TrinityApp';
import { dayKey } from '../logic/seed';

// Check-out is never blocked. A person who has not put today's work in My work or sent the daily report
// can still check out, and is told what is missing; the record keeps it for their manager.
describe('check-out reminds about today\'s work and the daily report, without blocking', () => {
  const start = () => { const a = new TrinityApp(); a.confirm = () => true; a.setState({ role: 'staff', company: {}, todos: [], reports: [] }); a.liveOn = () => false; return a; };

  it('checks out with nothing done, and says what is missing', () => {
    const a = start(), k = a.me().k;
    const inn = a.clock(k, '', { face: true, live: true });
    expect(inn.kind).toBe('in');
    expect(inn.remind).toMatch(/daily report/);
    expect(inn.remind).not.toMatch(/cannot check out/);
    const out = a.clock(k, '', { face: true, live: true });
    expect(out.kind).toBe('out');
    expect(out.warn).toBe('You haven\'t submitted your daily report, and nothing is in your to-do list for today.');
    expect(a.attendanceOf(k, dayKey(0)).outMissing).toEqual(['todo', 'report']);
  });

  it('names only what is missing, and says nothing when both are done', () => {
    let a = start(), k = a.me().k;
    a.clock(k, '', { face: true, live: true });
    a.addTodo('Called the client about the stand');
    expect(a.clock(k, '', { face: true, live: true }).warn).toBe('You haven\'t submitted your daily report for today.');
    a = start(); k = a.me().k;
    a.clock(k, '', { face: true, live: true });
    a.addTodo('Called the client');
    a.setState({ reports: [{ id: 'R1', by: k, at: dayKey(0), kind: 'daily' }] });
    const out = a.clock(k, '', { face: true, live: true });
    expect(out.warn).toBe('');
    expect(a.attendanceOf(k, dayKey(0)).outMissing).toEqual([]);
  });

  it('Management is not held to it', () => {
    const a = new TrinityApp();
    expect(a.dayDuties(a.ROLES.ceo.k).ok).toBe(true);
  });
});

describe('fingerprint check-in', () => {
  it('only the person themselves, recorded as fingerprint, keeps the face; no head turn needed', () => {
    const a = new TrinityApp(); a.confirm = () => true; a.setState({ role: 'staff', company: {}, todos: [], reports: [], faces: [] });
    const k = a.me().k;
    a.saveFace(k, [[0.1, 0.2]], true);
    expect(a.saveFinger(k, { id: 'abc', dev: 'Android phone' })).toBe('');
    expect(a.state.faces.find(f => f.k === k)).toMatchObject({ ds: [[0.1, 0.2]], fp: [{ id: 'abc', dev: 'Android phone' }] });
    expect(a.saveFinger('XX', { id: 'z' })).toMatch(/own fingerprint/);
    const inn = a.clock(k, '', { finger: true });
    expect(inn.kind).toBe('in');
    expect(a.attendanceOf(k, dayKey(0)).how).toBe('finger-self');
    expect(a.clock(k === 'FM' ? 'MK' : 'FM', '', { finger: true }).error).toBeTruthy();
    a.removeFace(k);
    expect(a.state.faces.find(f => f.k === k)).toEqual({ k, fp: [{ id: 'abc', at: dayKey(0), dev: 'Android phone' }] });
  });
});
