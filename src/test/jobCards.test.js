import { describe, it, expect } from 'vitest';
import TrinityApp from '../logic/TrinityApp';

const app = role => { const a = new TrinityApp(); a.confirm = () => true; a.setState({ role }); return a; };
const PRJ = { id: 'PRJ-0901', name: 'TPDC Marathon 2026', client: 'CRDB Bank PLC', st: 'on', stage: 6, at: '2026-11-20', setupDate: '2026-12-01', pm: 'MM' };
const LINES = [{ item: 'Tent', n: 1, rate: 900000, days: 1, events: 1 }, { item: 'Banner printing', n: 5, rate: 60000, days: 1, events: 1 }];
const withProject = a => { a.setState({ projects: [PRJ, ...a.state.projects] }); return a; };

describe('Job cards', () => {
  it('made from an invoice: filled in, stamped, signed by the client, sent for payment, paid', () => {
    const a = withProject(app('gm'));
    expect(a.navFor('gm').some(i => i[0] === 'jobcards')).toBe(true);
    expect(a.saveInvoice({ c: 'CRDB Bank PLC', p: PRJ.id, title: 'TPDC Marathon 2026', lines: LINES })).toBe('');
    const inv = a.state.invoices[0];

    // The invoice row offers the next step: the job card.
    let row = a.renderVals().FH.invoices.find(i => i.id === inv.id);
    expect(row.jc.has).toBe(false);
    row.jc.make();
    expect(a.state.page).toBe('jobcards');
    const j = a.jcs()[0];
    expect(j).toMatchObject({ id: 'JC-0001', st: 'draft', inv: inv.id, p: PRJ.id, c: 'CRDB Bank PLC', pn: 'TPDC Marathon 2026', dur: '1 day' });
    expect(j.lines.map(l => [l.date, l.desc, l.qty, l.st])).toEqual([['2026-12-01', 'Tent', 1, 'Done'], ['2026-12-01', 'Banner printing', 5, 'Done']]);
    // A second tap opens the same card, never a second one.
    a.startJobCard({ inv: inv.id });
    expect(a.jcs().length).toBe(1);

    // Draft: no stamp on the card.
    expect(a.jobCardHtml(j.id)).toMatch(/JOB CARD/);
    expect(a.jobCardHtml(j.id)).toMatch(/DRAFT/);
    expect(a.jobCardHtml(j.id)).not.toMatch(/company-stamp/);
    expect(a.clientSignedJc(j.id, { name: 'Asha' })).toMatch(/Stamp the job card/);

    expect(a.saveJobCard(j.id, { lines: [] })).toMatch(/at least one line/);
    expect(a.saveJobCard(j.id, { lines: [...j.lines, { date: '2026-12-01', desc: 'Transport', qty: '1', st: 'Done', rem: '' }] })).toBe('');
    expect(a.stampJobCard(j.id)).toBe('');
    expect(a.jc(j.id).st).toBe('issued');
    const html = a.jobCardHtml(j.id);
    expect(html).toMatch(/company-stamp/);
    expect(html).toMatch(/Transport/);
    expect(html).toMatch(/01 Dec 2026/);
    expect((html.match(/class=blank/g) || []).length).toBe(14 - 3);
    expect(html).toMatch(new RegExp(inv.no));

    expect(a.sendJcForPayment(j.id)).toMatch(/client signs/);
    expect(a.clientSignedJc(j.id, { name: ' ' })).toMatch(/name of the person/);
    expect(a.clientSignedJc(j.id, { name: 'Asha M.', at: '2026-12-02' })).toBe('');
    expect(a.saveJobCard(j.id, { lines: j.lines })).toMatch(/signed/);
    expect(a.jobCardHtml(j.id)).toMatch(/Asha M\./);

    expect(a.sendJcForPayment(j.id)).toBe('');
    expect(a.jc(j.id).st).toBe('payment');
    expect(a.state.invoices.find(i => i.id === inv.id).jc).toBe(j.id);
    expect(a.state.notes.some(n => n.to === a.ROLES.finance.k && /ready for payment/.test(n.t))).toBe(true);
    row = a.renderVals().FH.invoices.find(i => i.id === inv.id);
    expect(row.jc).toMatchObject({ has: true, no: 'JC-0001', step: 'Sent for payment' });

    // Paid when its invoice is paid.
    a.setState({ invoices: a.state.invoices.map(i => (i.id === inv.id ? Object.assign({}, i, { st: 'paid' }) : i)) });
    expect(a.jcStep(a.jc(j.id))).toBe('paid');
    a.setState({ jcFilter: 'paid' });
    expect(a.renderVals().JC.list.map(x => x.id)).toEqual([j.id]);
  });

  it('editing a stamped card takes the stamp off; one step back undoes a mistake', () => {
    const a = withProject(app('finance'));
    const G = a.navGroups('finance');
    expect(G[0][1].map(i => i[0])).toEqual(['float', 'requests', 'finance']);
    expect(G[1][1].some(i => i[0] === 'jobcards')).toBe(true);
    const r = a.newJobCard({ p: PRJ.id });
    expect(a.stampJobCard(r.id)).toBe('');
    expect(a.saveJobCard(r.id, { lines: [{ desc: 'Music', qty: '1', st: 'Done' }] })).toBe('');
    expect(a.jc(r.id)).toMatchObject({ st: 'draft', stamp: null });
    expect(a.stampJobCard(r.id)).toBe('');
    expect(a.clientSignedJc(r.id, { name: 'Juma' })).toBe('');
    expect(a.backJobCard(r.id)).toBe('');
    expect(a.jc(r.id)).toMatchObject({ st: 'issued', signed: null });
  });

  it('Operations and the PM make and move cards but do not stamp them; Reception has none', () => {
    const a = withProject(app('operations'));
    expect(a.navFor('operations').some(i => i[0] === 'jobcards')).toBe(true);
    const r = a.newJobCard({ p: PRJ.id });
    expect(r.id).toBe('JC-0001');
    expect(a.stampJobCard(r.id)).toMatch(/Management, the GM or Finance/);
    const V = a.renderVals().JC.list[0];
    expect(V.doStamp).toBe(null);
    expect(V.needsStamp).toBe(true);
    expect(a.deleteJobCard(r.id)).toBe('');
    expect(a.jcs().length).toBe(0);

    const b = app('reception');
    expect(b.renderVals().JC).toBe(null);
    expect(b.navFor('reception').some(i => i[0] === 'jobcards')).toBe(false);
  });

  it('from a project with no invoice: Finance is told to make the invoice', () => {
    const a = withProject(app('ceo'));
    a.setState({ projects: a.state.projects.map(p => (p.id === PRJ.id ? Object.assign({}, p, { budget: { lines: [{ item: 'Tent', qty: 2, cost: 100 }, { item: 'Sound system', qty: 1, cost: 50 }] } }) : p)) });
    const r = a.newJobCard({ p: PRJ.id });
    expect(a.jc(r.id).inv).toBe('');
    expect(a.jc(r.id).lines.map(l => [l.desc, l.qty])).toEqual([['Tent', 2], ['Sound system', 1]]);
    a.stampJobCard(r.id); a.clientSignedJc(r.id, { name: 'Client' });
    expect(a.sendJcForPayment(r.id)).toBe('');
    expect(a.state.notes.some(n => /ready for payment/.test(n.t) && /no invoice yet/.test(n.s))).toBe(true);
    a.setState({ jcFilter: 'payment' });
    expect(typeof a.renderVals().JC.list[0].makeInvoice).toBe('function');
  });
});
