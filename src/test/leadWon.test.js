import { describe, it, expect } from 'vitest';
import TrinityApp from '../logic/TrinityApp';

const app = () => { const a = new TrinityApp(); a.confirm = () => true; a.setState({ role: 'ceo' }); return a; };
const L = (id, extra) => Object.assign({ id, sv: 2, c: 'Client ' + id, t: 'Job ' + id, v: 50, s: 1, owner: 'NL', hist: [] }, extra);

describe('lead won / lost counts', () => {
  it('counts won and lost leads, including unversioned and worded ones', () => {
    const a = app();
    a.setState({ leads: [L('A', { s: 5 }), L('B', { s: 6, lost: 'No budget' }), L('C', { sv: undefined, s: 5 }), L('D', { sv: undefined, s: 6 }), L('E', { s: 'Won' }), L('F', { s: 'closed-lost' }), L('G', { s: 2 })] });
    const CR = a.renderVals().CR;
    expect(CR.won.length).toBe(3);
    expect(CR.lost.length).toBe(3);
  });

  it('a lead with a project counts as won, a lost lead stays lost', () => {
    const a = app();
    a.setState({ leads: [L('A', { s: 2 }), L('B', { s: 3, job: 'PRJ9' }), L('C', { s: 6 }), L('D', { s: 1 })],
      projects: [{ id: 'PRJ1', name: 'x', client: 'Client A', st: 'on', lead: 'A' }, { id: 'PRJ2', name: 'y', client: 'Client C', st: 'on', lead: 'C' }] });
    const CR = a.renderVals().CR;
    expect(CR.won.map(r => r.id).sort()).toEqual(['A', 'B']);
    expect(CR.lost.map(r => r.id)).toEqual(['C']);
    expect(CR.stages.reduce((n, s) => n + s.n, 0)).toBe(1);
  });

  it('creating a project from a lead marks it won', () => {
    const a = app();
    a.setState({ leads: [L('A', { s: 2 }), L('B', { s: 6 })] });
    const id = a.newProject({ client: 'Client A', name: 'Job A', lead: 'A' });
    expect(id).toMatch(/^PRJ/);
    expect(a.state.leads[0]).toMatchObject({ s: 5, sv: 2 });
    expect(a.state.leads[0].hist.at(-1).s).toBe(5);
    a.newProject({ client: 'Client B', name: 'Job B', lead: 'B' });
    expect(a.state.leads[1].s).toBe(6);
    a.newProject({ client: 'Client Z', name: 'No lead' });
    expect(a.renderVals().CR.won.length).toBe(1);
  });

  it('pushing a lead to a project marks it won', () => {
    const a = app();
    a.setState({ leads: [L('A', { s: 2 })] });
    a.go = () => {};
    const id = a.pushLead('A');
    expect(id).toMatch(/^PRJ/);
    expect(a.state.leads[0]).toMatchObject({ s: 5, job: id });
    expect(a.renderVals().CR.won.length).toBe(1);
  });
});
