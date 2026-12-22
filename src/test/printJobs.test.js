import { describe, it, expect } from 'vitest';
import TrinityApp from '../logic/TrinityApp';

const app = role => { const a = new TrinityApp(); a.confirm = () => true; a.setState({ role }); return a; };

describe('Printing desk', () => {
  it('Printing adds a job and one button walks it: Start printing → Finishing → Ready → Delivered ✅', () => {
    const a = app('production');
    expect(a.navFor('production')[0][0]).toBe('printjobs');
    expect(a.ROLES.production.home).toBe('printjobs');
    expect(a.addPrintJob({ pn: 'X', desc: '' })).toMatch(/what to print/);
    expect(a.addPrintJob({ desc: 'Banners' })).toMatch(/project or write the customer/);
    const p = a.state.projects[0];
    expect(a.addPrintJob({ p: p.id, desc: 'Roll-up banners', qty: '3', measures: '85 x 200 cm', due: '2026-12-30', cost: '450,000' })).toBe('');
    expect(a.pjs()[0]).toMatchObject({ st: 'received', qty: 3, cost: 450000, who: a.me().k, pn: p.client + ' · ' + p.name });
    const step = () => { const V = a.renderVals().PJ, j = [...V.cols[0].list, ...V.cols[1].list, ...V.cols[2].list][0]; const l = j.main.l; j.main.go(); return l; };
    expect([step(), step(), step(), step()]).toEqual(['Start printing', 'Finishing', 'Ready', 'Delivered ✅']);
    expect(a.pjs()[0].st).toBe('done');
    const V = a.renderVals().PJ;
    expect(V.nums.doneMonth).toBe(1);
    expect(V.cols[3].list[0].main).toBe(null);
    V.cols[3].list[0].undo();
    expect(a.pjs()[0].st).toBe('ready');
    expect(a.editPrintJob(a.pjs()[0].id, { material: 'Vinyl 6 m²', waste: '0.5 m²' })).toBe('');
    const rows = a.printReportRows(a.pjs()[0].date.slice(0, 7));
    expect(rows[1].slice(5, 7)).toEqual(['Vinyl 6 m²', '0.5 m²']);
    expect(a.sendPrintDay()).toMatch(/in production 0 · ready 1/);
  });

  it('Creative sends a job in: it lands with the Printing head, who is told; Creative cannot move it', () => {
    const a = app('creative'), head = a.printHead();
    expect(a.navFor('creative').some(i => i[0] === 'printjobs')).toBe(true);
    expect(a.addPrintJob({ pn: 'CRDB', desc: 'Backdrop 6x3m' })).toBe('');
    const j = a.pjs()[0];
    expect(j.who).toBe(head);
    expect(a.state.notes.some(n => n.to === head && /New print job/.test(n.t))).toBe(true);
    expect(j.st).toBe('new');
    expect(a.renderVals().PJ.cols[0].list[0].main).toBe(null);
    expect(a.stepPrintJob(j.id)).toMatch(/Only Printing/);
    a.setState({ role: 'production' });
    expect(a.renderVals().PJ.cols[0].list[0].main.l).toBe('Receive');
    expect(a.stepPrintJob(j.id)).toBe('');
    expect(a.state.notes.some(n => /Print job received/.test(n.t))).toBe(true);
    expect(a.movePrintJob(j.id, 'done')).toBe('');
    expect(a.state.notes.some(n => /Print job delivered/.test(n.t))).toBe(true);
  });

  it('Finance has no Printing desk; the month report lists jobs with a total', () => {
    const b = app('finance');
    expect(b.renderVals().PJ).toBe(null);
    expect(b.navFor('finance').some(i => i[0] === 'printjobs')).toBe(false);
    const a = app('production');
    a.addPrintJob({ pn: 'Walk-in', desc: 'Stickers', qty: 100, cost: 50000 });
    a.addPrintJob({ pn: 'Walk-in', desc: 'Flyers', qty: 500, cost: 120000 });
    const rows = a.printReportRows(a.pjs()[0].date.slice(0, 7));
    expect(rows[0][0]).toBe('Date');
    expect(rows[rows.length - 1]).toEqual(['Total', '', '2 jobs', '', '', '', '', 170000]);
    expect(a.renderVals().PJ.fileProblem({ name: 'costs.xlsx', size: 1000 })).toBe('');
    expect(a.renderVals().PJ.fileProblem({ name: 'x.exe', size: 1 })).toMatch(/Excel/);
  });
});

describe('Printing desk page', () => {
  it('renders the big New job button, the numbers and three lists', async () => {
    const { renderToString } = await import('react-dom/server');
    const { createElement } = await import('react');
    const Page = (await import('../pages/custom/PrintJobsPage')).default;
    const a = app('production');
    a.addPrintJob({ pn: 'CRDB', desc: 'Roll-ups', qty: 2 });
    const html = renderToString(createElement(Page, { v: a.renderVals() }));
    ['Printing desk', '+ New job', 'Roll-ups', 'To do', 'Ongoing', 'Ready', 'Done ✅', 'Start printing', 'Send today’s report'].forEach(t => expect(html).toContain(t));
  });
});
