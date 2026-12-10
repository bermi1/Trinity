// A project can carry up to 3 client purchase orders, each with number, vendor number, date and file.
import { describe, it, expect } from 'vitest';
import TrinityApp from '../logic/TrinityApp';

function app(role) {
  const a = new TrinityApp({});
  a.setState = function (u) { this.state = Object.assign({}, this.state, typeof u === 'function' ? u(this.state) : u); };
  a.state = Object.assign({}, a.state, { role });
  return a;
}
const proj = (a, id) => a.state.projects.find(p => p.id === id);

describe('several purchase orders on one project', () => {
  it('adds up to 3 POs, edits one, removes an added one, and the invoice line lists them all', async () => {
    const a = app('pa');
    a.setState({ projects: [{ id: 'P1', name: 'X', client: 'C', flow: 'execution', st: 'on', notes: [], team: [] }], page: 'project', projectId: 'P1' });
    expect(await a.recordPO('P1', { no: 'PO-1', date: '2026-12-01', vendor: 'V9' })).toBeFalsy();
    let V = a.renderVals().PV.po;
    expect(V.list).toHaveLength(1);
    expect(V.canAdd).toBe(true);
    expect(await V.add({ no: 'PO-2', date: '2026-12-05', vendor: 'V9' })).toBeFalsy();
    expect(await a.renderVals().PV.po.add({ no: 'po-2', date: '2026-12-06' })).toMatch(/already/);
    expect(await a.renderVals().PV.po.add({ no: 'PO-3', date: '2026-12-08', vendor: 'V10' })).toBeFalsy();
    V = a.renderVals().PV.po;
    expect(V.list.map(x => x.no)).toEqual(['PO-1', 'PO-2', 'PO-3']);
    expect(V.canAdd).toBe(false);
    expect(await a.recordPO('P1', { no: 'PO-4', date: '2026-12-09' }, 3)).toMatch(/up to 3/);
    // Edit the second one; the first stays the project's main PO.
    expect(await V.list[1].save({ no: 'PO-2B', date: '2026-12-05', vendor: 'V9' })).toBeFalsy();
    expect(proj(a, 'P1').pos.map(x => x.no)).toEqual(['PO-1', 'PO-2B', 'PO-3']);
    expect(proj(a, 'P1').po.no).toBe('PO-1');
    expect(V.list[0].remove).toBeNull();
    expect(a.renderVals().PV.po.list[2].remove()).toBeFalsy();
    expect(proj(a, 'P1').pos.map(x => x.no)).toEqual(['PO-1', 'PO-2B']);
    expect(a.posOf(proj(a, 'P1')).length).toBe(2);
  });
  it('a project saved with one PO (older data) still shows it', () => {
    const a = app('pa');
    a.setState({ projects: [{ id: 'P2', name: 'Y', client: 'C', flow: 'execution', st: 'on', notes: [], team: [], po: { no: 'OLD-1', date: '2026-11-01', vendor: '', by: 'pa' } }], page: 'project', projectId: 'P2' });
    expect(a.renderVals().PV.po.list.map(x => x.no)).toEqual(['OLD-1']);
  });
});
