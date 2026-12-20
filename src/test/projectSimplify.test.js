// The simplified project flow: Brief, Design and Proposal are optional paperwork. A project still at one
// of them moves itself to execution once a project request, an invoice or a PO shows the work is under way.
import { describe, it, expect } from 'vitest';
import TrinityApp from '../logic/TrinityApp';

const app = role => { const a = new TrinityApp(); a.confirm = () => true; a.setState({ role }); return a; };
const proj = (a, id) => a.state.projects.find(p => p.id === id);
const lastNote = (a, id) => { const n = proj(a, id).notes || []; return n[n.length - 1]; };

describe('auto-advance to execution', () => {
  it('a project money request on a project at Brief moves it to Execution, noted', () => {
    const a = app('ceo');
    const id = a.newProject({ client: 'Kilimo Bank', name: 'Store Opening' });
    expect(proj(a, id).flow).toBe('brief');
    const rid = a.createRequest({ type: 'project', p: id, amt: 300000, purpose: 'Transport', cat: 'Operations' });
    expect(rid).toMatch(/^REQ/);
    expect(proj(a, id).flow).toBe('execution');
    expect(lastNote(a, id)).toMatchObject({ step: 'execution', auto: true });
    expect(lastNote(a, id).t).toMatch(/^Moved to Execution automatically · money request REQ/);
  });

  it('an internal request does not move a project', () => {
    const a = app('ceo');
    const id = a.newProject({ client: 'Kilimo Bank', name: 'Store Opening' });
    a.createRequest({ type: 'internal', p: id, amt: 1000, purpose: 'Tea' });
    expect(proj(a, id).flow).toBe('brief');
  });

  it('a PO on a project at Design moves it to Execution', async () => {
    const a = app('pa');
    const id = a.newProject({ client: 'Kilimo Bank', name: 'Store Opening' });
    a.setProject(id, { flow: 'design' });
    expect(await a.recordPO(id, { no: 'PO-7', date: '2026-12-01' })).toBe('');
    expect(proj(a, id).flow).toBe('execution');
    expect(lastNote(a, id).t).toMatch(/PO PO-7 received/);
  });

  it('a new invoice on a project at Proposal moves it to Execution', () => {
    const a = app('ceo');
    const id = a.newProject({ client: 'Kilimo Bank', name: 'Store Opening' });
    a.setProject(id, { flow: 'proposal' });
    expect(a.saveInvoice({ c: 'Kilimo Bank', p: id, lines: [{ item: 'Stage', n: 1, rate: 1000000 }] })).toBe('');
    expect(proj(a, id).flow).toBe('execution');
  });

  it('leaves Budget, Approval, Execution and Closed projects where they are', () => {
    const a = app('ceo');
    const id = a.newProject({ client: 'Kilimo Bank', name: 'Store Opening' });
    for (const f of ['budget', 'approval', 'execution', 'closed']) {
      a.setProject(id, { flow: f });
      expect(a.autoStart(id, 'x')).toBe(false);
      expect(proj(a, id).flow).toBe(f);
    }
  });
});

describe('optional proposal file', () => {
  it('Client Service sends the project to Operations without a proposal file', async () => {
    const a = app('clientservice');
    const id = a.newProject({ client: 'Kilimo Bank', name: 'Store Opening' });
    a.setProject(id, { flow: 'proposal' });
    expect(await a.uploadProposal(id, null, 'Quote agreed by phone')).toBe('');
    expect(proj(a, id).flow).toBe('budget');
    expect(proj(a, id).proposal).toBeUndefined();
    expect(lastNote(a, id).t).toMatch(/No proposal file · sent to Operations for the budget · Quote agreed by phone/);
  });

  it('a request can be made from the project page at any step', () => {
    const a = app('ceo');
    const id = a.newProject({ client: 'Kilimo Bank', name: 'Store Opening' });
    a.setState({ projectId: id });
    expect(typeof a.renderVals().PV.reqMoney).toBe('function');
  });
});
