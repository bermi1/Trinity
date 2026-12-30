import { describe, it, expect } from 'vitest';
import { pageFor, range } from '../../public/_worker.js';

describe('Cloudflare routing', () => {
  it('sends every address to its page', () => {
    const want = {
      '/': null, '/office': '/office', '/projects': '/office', '/office.html': '/office',
      '/website': '/website/', '/website/work/supa-cup': '/website/work/supa-cup/', '/website/work/': null, '/website/site.css': null,
      '/bmc26/aB3': '/invite', '/i/aB3': '/invite', '/crdb': '/crdb', '/crdb/x/y': '/crdb', '/crdb-bmc-2026': '/crdb',
      '/crdb-bmc-2026/control': '/control', '/crdb-bmc-2026/scan': '/control', '/crdb-bmc-2026/recheck': '/control', '/crdb-bmc-2026/live': '/live',
      '/tms/events': '/control', '/tms/events/1': '/control', '/register': '/register', '/card/thadeo-trazias': '/card',
    };
    for (const [path, page] of Object.entries(want)) expect([path, pageFor(path)]).toEqual([path, page]);
  });
  it('reads the part of a video a phone asks for', () => {
    expect(range('bytes=0-1', 100)).toEqual([0, 1]);
    expect(range('bytes=50-', 100)).toEqual([50, 99]);
    expect(range('bytes=-10', 100)).toEqual([90, 99]);
    expect(range('bytes=200-', 100)).toBe('bad');
    expect(range(null, 100)).toBe(null);
  });
});
