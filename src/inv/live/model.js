// Live attendance screen: pure helpers (tested in src/test/invLive.test.js).
export const ZONES = ['Northern', 'Lake', 'Coastal', 'Central', 'Western', 'Dar es Salaam', 'Highland', 'Southern'];
export const COUNTRIES = ['Burundi', 'DR Congo'];
// Everyone else, so the cards add up to the total: Head Office, subsidiaries, and guests with no zone.
export const OTHERS = ['Head Office', 'Subsidiaries', 'Others'];
// How a group is named on the screen: the Tanzanian zones say "Zone", Dar es Salaam and the countries do not.
export const label = n => (ZONES.includes(n) && n !== 'Dar es Salaam' ? n + ' Zone' : n);
export const pct = (a, b) => (b > 0 ? Math.min(100, Math.round((a / b) * 100)) : 0);

// The Tanzanian zones (the race: highest share arrived, then most people), then Burundi and DR Congo.
export function board(data) {
  const g = (data && data.groups) || [];
  const row = x => ({ name: x.grp, confirmed: +x.confirmed || 0, in: +x.in || 0, bmIn: +x.bm_in || 0, bmConfirmed: +x.bm_confirmed || 0, p: pct(+x.in || 0, +x.confirmed || 0) });
  const zones = g.filter(x => ZONES.includes(x.grp)).map(row).sort((a, b) => b.p - a.p || b.in - a.in || a.name.localeCompare(b.name));
  const countries = COUNTRIES.map(n => g.find(x => x.grp === n) || { grp: n }).map(row);
  // Any other group the server sends is added to "Others", so nothing is left off the screen.
  const known = new Set([...ZONES, ...COUNTRIES, 'Head Office', 'Subsidiaries']);
  const others = OTHERS.map(n => {
    const list = n === 'Others' ? g.filter(x => !known.has(x.grp)) : g.filter(x => x.grp === n);
    return row(list.reduce((a, x) => ({ grp: n, confirmed: a.confirmed + (+x.confirmed || 0), in: a.in + (+x.in || 0), bm_in: a.bm_in + (+x.bm_in || 0), bm_confirmed: a.bm_confirmed + (+x.bm_confirmed || 0) }), { grp: n, confirmed: 0, in: 0, bm_in: 0, bm_confirmed: 0 }));
  });
  const all = [...zones, ...countries, ...others];
  return { zones, countries, others, sum: { in: all.reduce((a, x) => a + x.in, 0), confirmed: all.reduce((a, x) => a + x.confirmed, 0) } };
}

// Which groups went up since the last refresh (for the pulse and "+n" on the card).
export function bumps(prev, next) {
  const out = {};
  if (!prev) return out;
  const before = {}; (prev.groups || []).forEach(x => { before[x.grp] = +x.in || 0; });
  (next.groups || []).forEach(x => { const d = (+x.in || 0) - (before[x.grp] || 0); if (d > 0) out[x.grp] = d; });
  return out;
}

export function ago(iso, now = Date.now()) {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return Math.floor(s / 60) + ' min ago';
  return Math.floor(s / 3600) + ' h ago';
}

export const hourLabel = h => (h % 12 || 12) + (h < 12 ? 'am' : 'pm');
