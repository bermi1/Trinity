const { chromium } = require('playwright'); const fs = require('fs');
const DIST = '/home/user/Trinity/dist-e2e';
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, acceptDownloads: true });
  const store = { event: { id: 'crdb-bmc-2026', client: 'CRDB Bank', title: 'Branch Managers Conference 2026', subtitle: 'CRDB NI MIMI', tagline: 'One Team · One Ambition · One Future', venue: 'Mt Meru Hotel, Arusha', dates: '10 – 11 December 2026', open: true, rehearsal: true,
    passes: [{ kind: 'conference', label: 'Branch Managers Conference', sub: 'Main Hall · Mt Meru Hotel', venue: 'Mt Meru Hotel, Arusha', days: ['2026-12-10','2026-12-11'], time: '' }, { kind: 'cocktail', label: 'Cocktail Party', sub: 'The Hub', venue: 'The Hub, Arusha', days: ['2026-12-11'], time: '' }], sms_text: '' },
    guests: [{ id: 'G1', event_id: 'crdb-bmc-2026', token: 'demoTok234', full_name: 'Your Name', title: '', phone: '', email: '', org: 'CRDB Bank', branch: '', category: 'Your job title', zone: '', passes: ['conference','cocktail'], rsvp: 'yes', rsvp_at: '2026-12-07T10:00:00Z', rsvp_note: '', opened_at: '2026-12-07T09:00:00Z', sms_status: 'sent', email_status: 'none' }],
    tickets: [{ guest_id: 'G1', kind: 'conference', code: 'ZPGLQ6CcvwLA' }, { guest_id: 'G1', kind: 'cocktail', code: 'Hk3mPq7Rt2Wx' }], scans: [], batches: [], portal: [], sessions: {} };
  await c.addInitScript(s => { localStorage.setItem('tm-inv-demo', s); localStorage.setItem('tm-inv-demo-seeded', '1'); }, JSON.stringify(store));
  await c.route(/\/bmc26\/[A-Za-z0-9]+$/, rt => rt.fulfill({ contentType: 'text/html', body: fs.readFileSync(DIST + '/invite.html', 'utf8') }));
  const p = await c.newPage(); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://localhost:4174/bmc26/demoTok234'); await p.waitForTimeout(3000);
  const el = await p.$('.g-pass'); await el.screenshot({ path: 'pv-screen.png' });
  const [d] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.getByRole('button', { name: /Save pass/ }).first().click()]);
  await d.saveAs('pv-saved.png');
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
