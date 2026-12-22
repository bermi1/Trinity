import { describe, it, expect } from 'vitest';
import TrinityApp from '../logic/TrinityApp';
import { niceDue } from '../lib/dates';

const app = role => { const a = new TrinityApp(); a.confirm = () => true; a.setState({ role }); return a; };

describe('Screen polish', () => {
  it('money shows one short way on tiles: millions and billions', () => {
    const a = app('ceo');
    expect(a.fmtM(18.6)).toBe('TZS 18.6M');
    expect(a.fmtM(1352.6)).toBe('TZS 1.35B');
    expect(a.fmtM(3000)).toBe('TZS 3B');
    expect(a.fmtM(0)).toBe('TZS 0');
    expect(a.fmtC(134100000)).toBe('TZS 134.1M');
    expect(a.fmtC(450000)).toBe('TZS 450,000');
  });

  it('typed due dates show one way; anything else as written', () => {
    expect(niceDue('12/12/2026')).toBe('12 Dec 2026');
    expect(niceDue('09.12.2026')).toBe('09 Dec 2026');
    expect(niceDue('2.December 2026')).toBe('02 Dec 2026');
    expect(niceDue('2026-12-01')).toBe('01 Dec 2026');
    expect(niceDue('TBC')).toBe('TBC');
    expect(niceDue('10-11/12/2026')).toBe('10-11/12/2026');
    expect(niceDue('31/02/2026')).toBe('31/02/2026');
    expect(niceDue('')).toBe('');
  });

  it('the everyday menu is shorter; team, attendance and event registration sit under More', () => {
    const G = app('ceo').navGroups('ceo');
    const first = G[0][1].map(i => i[0]), more = G.find(g => g[2])[1].map(i => i[0]);
    expect(first).not.toEqual(expect.arrayContaining(['team']));
    expect(more).toEqual(expect.arrayContaining(['team', 'attendance', 'event']));
  });

  it('the Approvals badge counts the same requests as Waiting for you', () => {
    const a = app('ceo'), v = a.renderVals();
    const badge = a.navFor('ceo').find(i => i[0] === 'requests')[3] || 0;
    const mine = a.visibleReqs(a.state).filter(r => r.st === 'pending' && a.awaitingMe(r)).length;
    expect(badge).toBe(mine);
    expect(v.HD.attN).toBeGreaterThanOrEqual(v.HD.att.length);
  });

  it('projects list shows live work before completed work', () => {
    const a = app('ceo');
    a.setState({ projFilter: 'all' });
    const rows = a.renderVals().projRows, done = rows.map(r => r.stl === 'Completed');
    expect(done.indexOf(true) === -1 || done.slice(done.indexOf(true)).every(Boolean)).toBe(true);
  });
});
