import { describe, it, expect } from 'vitest';
import { board, bumps, ago, pct } from '../inv/live/model';

const D = { groups: [
  { grp: 'Lake', confirmed: 10, in: 5, bm_confirmed: 8, bm_in: 4 }, { grp: 'Northern', confirmed: 10, in: 9, bm_confirmed: 9, bm_in: 8 },
  { grp: 'Head Office', confirmed: 100, in: 20 }, { grp: 'Subsidiaries', confirmed: 5, in: 0 }, { grp: 'Southern', confirmed: 0, in: 0 }
] };

describe('live attendance screen', () => {
  it('ranks zones by share arrived and keeps Head Office and Subsidiaries apart', () => {
    const b = board(D);
    expect(b.zones.map(z => z.name)).toEqual(['Northern', 'Lake', 'Southern']);
    expect(b.zones[0]).toMatchObject({ in: 9, confirmed: 10, p: 90, bmIn: 8 });
    expect(b.other.map(z => z.name)).toEqual(['Head Office', 'Subsidiaries']);
  });
  it('shows which groups went up since the last refresh', () => {
    const next = { groups: D.groups.map(g => g.grp === 'Lake' ? { ...g, in: 7 } : g) };
    expect(bumps(null, next)).toEqual({});
    expect(bumps(D, next)).toEqual({ Lake: 2 });
  });
  it('percent and time helpers are safe', () => {
    expect(pct(3, 0)).toBe(0); expect(pct(12, 10)).toBe(100);
    expect(ago(new Date(Date.now() - 5000).toISOString())).toBe('just now');
    expect(ago(new Date(Date.now() - 180000).toISOString())).toBe('3 min ago');
  });
});
