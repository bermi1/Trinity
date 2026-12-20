import { describe, it, expect } from 'vitest';
import TrinityApp from '../logic/TrinityApp';

const app = role => { const a = new TrinityApp(); a.confirm = () => true; a.setState({ role }); return a; };

describe('Printing jobs', () => {
  it('Creative assigns to Printing; Printing moves New → Ongoing → Done and Creative is told', () => {
    const a = app('creative'), cr = a.me().k, pr = a.ROLES.production.k;
    expect(a.navFor('creative').some(i => i[0] === 'printjobs')).toBe(true);
    expect(a.addPrintJob({ desc: '', pn: 'X', who: pr })).toMatch(/description/);
    expect(a.addPrintJob({ desc: 'Banners', who: pr })).toMatch(/project/);
    const p = a.state.projects[0];
    expect(a.addPrintJob({ p: p.id, desc: '3 roll-up banners', date: '2026-12-20', qty: '3', measures: '85 x 200 cm', cost: '450,000', who: pr })).toBe('');
    const j = a.pjs()[0];
    expect(j).toMatchObject({ st: 'new', qty: 3, cost: 450000, measures: '85 x 200 cm', who: pr, by: cr });
    expect(a.state.notes.some(n => n.to === pr && /Print job for you/.test(n.t))).toBe(true);
    expect(a.movePrintJob(j.id, 'ongoing')).toMatch(/Only the person/);

    a.setState({ role: 'production' });
    expect(a.navFor('production').some(i => i[0] === 'printjobs')).toBe(true);
    const V = a.renderVals().PJ;
    expect(V.assign).toBe(false);
    expect(V.cols[0].list).toHaveLength(1);
    expect(a.movePrintJob(j.id, 'ongoing')).toBe('');
    expect(a.editPrintJob(j.id, { cost: '480000' })).toBe('');
    expect(a.renderVals().PJ.cols[1].list[0].costN).toBe(480000);
    expect(a.movePrintJob(j.id, 'done')).toBe('');
    expect(a.pjs()[0].st).toBe('done');
    expect(a.state.notes.some(n => n.to === cr && /Print job done/.test(n.t))).toBe(true);
  });

  it('Printing can record a job received from Creative; other departments cannot assign', () => {
    const a = app('production');
    expect(a.addPrintJob({ pn: 'CRDB backdrop', desc: 'Backdrop 6x3m', from: a.ROLES.creative.k })).toBe('');
    expect(a.pjs()[0]).toMatchObject({ who: a.me().k, by: a.ROLES.creative.k, st: 'new' });
    const b = app('finance');
    expect(b.addPrintJob({ pn: 'X', desc: 'Y', who: b.ROLES.production.k })).toMatch(/Only Creative or Management/);
    expect(b.renderVals().PJ).toBe(null);
    expect(b.navFor('finance').some(i => i[0] === 'printjobs')).toBe(false);
    expect(app('ceo').navFor('ceo').some(i => i[0] === 'printjobs')).toBe(true);
  });

  it('only spreadsheets, PDFs or photos under 10 MB can be attached', () => {
    const a = app('production');
    const P = a.renderVals().PJ;
    expect(P.fileProblem({ name: 'costs.xlsx', size: 1000 })).toBe('');
    expect(P.fileProblem({ name: 'virus.exe', size: 10 })).toMatch(/Excel/);
    expect(P.fileProblem({ name: 'big.xlsx', size: 11 * 1048576 })).toMatch(/too big/);
  });
});

describe('Printing jobs page', () => {
  it('renders the three sections with a job', async () => {
    const { renderToString } = await import('react-dom/server');
    const { createElement } = await import('react');
    const Page = (await import('../pages/custom/PrintJobsPage')).default;
    const a = app('creative');
    a.addPrintJob({ pn: 'CRDB', desc: 'Roll-ups', qty: 2, who: a.ROLES.production.k });
    const html = renderToString(createElement(Page, { v: a.renderVals() }));
    expect(html).toContain('Printing jobs');
    expect(html).toContain('Roll-ups');
    expect(html).toContain('Ongoing');
    expect(html).toContain('Done ✅');
  });
});
