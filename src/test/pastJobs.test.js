import { describe, it, expect } from 'vitest';
import TrinityApp from '../logic/TrinityApp';

const app = (role, projects = []) => { const a = new TrinityApp(); a.confirm = () => true; a.setState({ role, projects, invoices: [], customers: [{ id: 'C1', n: 'CRDB BANK PLC' }] }); return a; };
const base = { client: 'CRDB BANK PLC', name: 'Branch opening', doneOn: '2026-01-15', poNo: '4500070001', poDate: '2026-01-10' };

describe('Past jobs', () => {
  it('the PA adds a finished job with its PO and it is ready to invoice', () => {
    const a = app('pa'), r = a.addPastJob(Object.assign({ val: '5000000', vendor: 'V9' }, base), { name: 'po.pdf', path: 'x/po.pdf' });
    expect(r.error).toBeUndefined();
    const p = a.state.projects[0];
    expect(p).toMatchObject({ id: r.id, flow: 'closed', st: 'done', prog: 100, val: 5, closedAt: '15 Jan 2026', po: { no: '4500070001', vendor: 'V9', file: { name: 'po.pdf' } } });
    expect(p.pos).toHaveLength(1);
    a.setState({ role: 'finance' });
    expect(a.saveInvoice({ c: p.client, p: p.id, signer: 'ED', lines: [{ item: 'Branding', rate: 1000 }] })).toBe('');
    expect(a.state.invoices[0].poNos).toEqual(['4500070001']);
  });
  it('refuses what is wrong or already there', () => {
    const a = app('pa'), e = f => a.addPastJob(Object.assign({}, base, f)).error;
    expect(e({ doneOn: '2999-01-01' })).toMatch(/future/);
    expect(e({ doneOn: '' })).toMatch(/date the job/);
    expect(e({ poDate: '' })).toMatch(/PO date/);
    expect(e({ poNo: '' })).toMatch(/PO number/);
    expect(a.state.projects).toHaveLength(0);
    expect(e({})).toBeUndefined();
    expect(e({ poNo: '1' })).toMatch(/already in the system/);
    expect(e({ name: 'Other' })).toMatch(/already on PRJ/);
    expect(e({ name: 'No PO', poNo: '', poDate: '' })).toBeUndefined();
    a.setState({ role: 'staff' }); expect(e({ name: 'Z', poNo: '' })).toMatch(/adds past jobs/);
  });
  it('the form keeps what was typed on a mistake and adds a new client only when saved', () => {
    const a = app('pa'); a.setState({ page: 'projects' });
    a.renderVals().addPast();
    a.setState({ form: Object.assign({}, a.state.form, base, { client: '__new__', nc_n: 'Azam', poDate: '' }) });
    const nw = a.state.modal.fields[0].opts[0].v; a.setState({ form: Object.assign({}, a.state.form, { client: nw }) });
    a.submitModal();
    expect(a.state.modalErr).toMatch(/PO date/); expect(a.state.customers).toHaveLength(1);
    a.setState({ form: Object.assign({}, a.state.form, { poDate: '2026-01-10' }) }); a.submitModal();
    expect(a.state.modal).toBeNull(); expect(a.state.customers.some(c => c.n === 'Azam')).toBe(true);
    expect(a.renderVals().projRows[0].client).toBe('Azam');
    a.setState({ role: 'creative' }); expect(a.renderVals().addPast).toBeNull();
  });
});

describe('Jobs that did not happen', () => {
  const P = { id: 'P1', name: 'Party', client: 'PUMA', flow: 'brief', st: 'on', prog: 0, val: 3, notes: [], team: [] };
  it('is stamped, leaves active and completed, cannot be invoiced, and can come back', () => {
    const a = app('pa', [P]); a.setState({ page: 'project', projectId: 'P1' });
    expect(a.markOff('P1', '')).toMatch(/what happened/);
    expect(a.markOff('P1', 'other', 'Chose another')).toBe('');
    expect(a.renderVals().PV.st.l).toBe('Went to another company');
    a.setState({ page: 'projects', projFilter: 'done' }); expect(a.renderVals().projRows).toHaveLength(0);
    a.setState({ projFilter: 'off' }); expect(a.renderVals().projRows[0].stl).toBe('Went to another company');
    a.setState({ role: 'finance', page: 'finance', finTab: 'invoices' });
    expect(JSON.stringify((a.renderVals().FIN || {}).projects || [])).not.toMatch(/P1/);
    a.setState({ role: 'pa' }); expect(a.bringBack('P1')).toBe('');
    expect(a.state.projects[0]).toMatchObject({ flow: 'brief', st: 'on', prog: 0, off: null });
  });
  it('is refused with a live invoice, and for staff', () => {
    const a = app('gm', [P]); a.setState({ invoices: [{ id: 'I1', p: 'P1', st: 'sent' }] });
    expect(a.markOff('P1', 'cancelled')).toMatch(/invoice/);
    a.setState({ invoices: [], role: 'staff' }); expect(a.markOff('P1', 'cancelled')).toMatch(/Only the GM/);
  });
});
