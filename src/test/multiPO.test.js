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

describe('invoice form: ongoing and closed projects, and the PO it is for', () => {
  it('lists ongoing and closed projects (not earlier stages), needs a PO choice when the project has 2, and keeps only the chosen PO', async () => {
    const a = app('ceo');
    a.setState({ customers: [{ n: 'C', tin: '1', vrn: '2' }], invoices: [], projects: [
      { id: 'P1', name: 'Gala', client: 'C', flow: 'execution', st: 'on', notes: [], team: [] },
      { id: 'P2', name: 'Old', client: 'C', flow: 'closed', st: 'done', notes: [], team: [] },
      { id: 'P3', name: 'Pitch', client: 'C', flow: 'proposal', st: 'on', notes: [], team: [] }] });
    await a.recordPO('P1', { no: 'PO-A', date: '2026-12-01', vendor: 'V1' });
    await a.recordPO('P1', { no: 'PO-B', date: '2026-12-03', vendor: 'V1' }, 1);
    const F = a.renderVals().FH;
    expect(F.projects.map(p => p.v)).toEqual(['P1', 'P2']);
    expect(F.projects[0].pos.map(x => x.no)).toEqual(['PO-A', 'PO-B']);
    const d = { c: 'C', p: 'P1', lines: [{ item: 'Stage', n: 1, rate: 1000, days: 1, events: 1 }] };
    expect(a.saveInvoice(Object.assign({}, d, { poNos: [] }))).toMatch(/Choose which purchase order/);
    expect(a.saveInvoice(Object.assign({}, d, { poNos: ['PO-B'] }))).toBe('');
    expect(a.state.invoices[0].poNos).toEqual(['PO-B']);
  });
});

describe('one PO per invoice', () => {
  it('keeps only the one chosen, even if several are sent', () => {
    const a = app('finance');
    a.setState({ projects: [{ id: 'P2', name: 'Y', client: 'C2', flow: 'execution', st: 'on', notes: [], team: [], pos: [{ no: 'PO-A', date: '2026-12-01', vendor: 'V1' }, { no: 'PO-B', date: '2026-12-02', vendor: 'V2' }], po: { no: 'PO-A' } }], invoices: [] });
    const d = { c: 'C2', p: 'P2', lines: [{ item: 'Stage', n: 1, rate: 1000, days: 1, events: 1 }] };
    expect(a.saveInvoice(Object.assign({}, d, { poNos: ['PO-B', 'PO-A'] }))).toBe('');
    expect(a.state.invoices[0].poNos).toEqual(['PO-B']);
  });
});

describe('invoice numbers start with TMS', () => {
  it('uses TMS by default and adds TMS to a typed number without it', async () => {
    const { tmsNo } = await import('../logic/finance.js');
    expect(tmsNo('')).toBe('');
    expect(tmsNo('INV-0035')).toBe('TMS-0035');
    expect(tmsNo('100497')).toBe('TMS-100497');
    expect(tmsNo('tms/2026/045')).toBe('TMS/2026/045');
    expect(tmsNo('TMS100491')).toBe('TMS100491');
    const a = app('finance');
    a.setState({ customers: [{ n: 'C' }], invoices: [], projects: [{ id: 'P9', name: 'Done', client: 'C', flow: 'closed', st: 'done', notes: [], team: [] }] });
    const d = { c: 'C', p: 'P9', lines: [{ item: 'Stage', n: 1, rate: 1000, days: 1, events: 1 }] };
    expect(a.saveInvoice(d)).toBe('');
    expect(a.state.invoices[0].no).toBe('TMS-0001');
    expect(a.saveInvoice(Object.assign({}, d, { no: 'INV-100497' }))).toBe('');
    expect(a.state.invoices[0].no).toBe('TMS-100497');
    expect(a.saveInvoice(Object.assign({}, d, { no: 'tms-100497' }))).toMatch(/already used/);
  });
});
