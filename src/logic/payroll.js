// Payroll (Tanzania mainland). The GM keeps the employee pay records and prepares the monthly run;
// the GM approves, then Management; Finance pays it. Paying records the net salaries in the cash
// book and the PAYE/SDL, NSSF and WCF amounts become this month's obligations. Each employee sees
// their own payslip.
// Mixed into TrinityApp, so `this` is the app.
const dayKey = (o = 0) => { const d = new Date(); d.setDate(d.getDate() + o); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

// PAYE on monthly taxable pay (gross less the employee's NSSF), Tanzania mainland bands.
export function paye(taxable) {
  const t = Math.max(0, taxable);
  if (t <= 270000) return 0;
  if (t <= 520000) return Math.round((t - 270000) * 0.08);
  if (t <= 760000) return Math.round(20000 + (t - 520000) * 0.20);
  if (t <= 1000000) return Math.round(68000 + (t - 760000) * 0.25);
  return Math.round(128000 + (t - 1000000) * 0.30);
}
export const RATES = { nssfEmp: 0.10, nssfEr: 0.10, sdl: 0.035, wcf: 0.005, heslb: 0.15 };

// One employee's pay for the month. Statutory items apply only when switched on in that employee's
// pay record (NSSF, PAYE, HESLB, SDL, WCF); nothing is deducted that was not set. Other deductions are
// lines with a description, entered by the GM on the month's payroll.
export const STAT = [['nssf', 'NSSF 10% (+10% employer)'], ['paye', 'PAYE'], ['heslb', 'HESLB loan 15%'], ['sdl', 'SDL 3.5% (employer)'], ['wcf', 'WCF 0.5% (employer)']];
export function payLine(e, deds) {
  const basic = Math.round(+e.basic || 0), allow = Math.round(+e.allow || 0), gross = basic + allow;
  const nssf = e.nssf ? Math.round(gross * RATES.nssfEmp) : 0, taxable = gross - nssf, tax = e.paye ? paye(taxable) : 0;
  const heslb = e.heslb ? Math.round(basic * RATES.heslb) : 0;
  const list = (Array.isArray(deds) ? deds : []).map(d => ({ d: String(d.d || '').trim(), amt: Math.max(0, Math.round(+d.amt || 0)) })).filter(d => d.amt > 0);
  const other = list.reduce((a, d) => a + d.amt, 0);
  return { basic, allow, gross, nssf, taxable, paye: tax, heslb, other, deds: list, net: gross - nssf - tax - heslb - other,
    erNssf: e.nssf ? Math.round(gross * RATES.nssfEr) : 0, sdl: e.sdl ? Math.round(gross * RATES.sdl) : 0, wcf: e.wcf ? Math.round(gross * RATES.wcf) : 0 };
}
const sumBy = (lines, k) => lines.reduce((a, l) => a + (l[k] || 0), 0);
export const monthLabel = m => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }); };

export const payrollMethods = {
  pr() { return Object.assign({ emp: {}, runs: [] }, this.state.payroll || {}); },
  canPayrollAdmin() { return ['gm', 'ceo'].includes(this.state.role || 'ceo'); },
  // Payroll is seen only by the GM and Management; everyone sees their own payslips.
  canSeePayroll() { return ['gm', 'ceo'].includes(this.state.role || 'ceo'); },
  setEmployee(k, f) {
    if (!this.canPayrollAdmin()) return 'The GM keeps the pay records';
    if (!(+f.basic > 0)) return 'Enter the basic salary';
    const P = this.pr();
    this.setState({ payroll: Object.assign({}, P, { emp: Object.assign({}, P.emp, { [k]: { basic: Math.round(+f.basic), allow: Math.round(+f.allow || 0), heslb: !!f.heslb, nssf: !!f.nssf, paye: !!f.paye, sdl: !!f.sdl, wcf: !!f.wcf, bank: (f.bank || '').trim(), acc: (f.acc || '').trim(), nssfNo: (f.nssfNo || '').trim(), tin: (f.tin || '').trim(), active: f.active !== false } }) }) });
    const draft = P.runs.find(r => r.st === 'draft');
    this.toast('Pay record saved · ' + this.av(k).n + (draft ? ' · the draft ' + monthLabel(draft.month) + ' payroll updates with it' : ''));
    return '';
  },
  // The GM prepares the month's run from the pay records.
  prepareRun(month) {
    if (!this.canPayrollAdmin()) return 'The GM prepares the payroll';
    const P = this.pr(); month = month || dayKey(0).slice(0, 7);
    if (P.runs.some(r => r.month === month && r.st !== 'reversed')) return monthLabel(month) + ' payroll already exists. To correct it, reverse it first';
    const lines = Object.keys(P.emp).filter(k => P.emp[k].active !== false).map(k => Object.assign({ k }, payLine(P.emp[k])));
    if (!lines.length) return 'Add pay records first';
    const run = { id: this.payRunId(month), month, lines, st: 'draft', by: this.me().k, at: dayKey(0) };
    this.setState({ payroll: Object.assign({}, P, { runs: [run, ...P.runs] }) });
    this.toast(monthLabel(month) + ' payroll prepared · ' + lines.length + ' employees');
    return '';
  },
  // How a DRAFT payroll differs from the pay records as they are now: employees with an active pay record
  // who are not on it (e.g. pay records added after the draft was prepared), employees on it whose pay
  // record was removed or switched off, and lines whose pay changed since. A draft is a snapshot taken when
  // it was prepared, so later pay-record changes only reach it through refreshRun.
  draftGaps(run) {
    const none = { add: [], drop: [], changed: [] };
    if (!run || run.st !== 'draft') return none;
    const P = this.pr(), active = Object.keys(P.emp).filter(k => P.emp[k].active !== false), on = run.lines.map(l => l.k);
    const keep = l => (Array.isArray(l.deds) ? l.deds : (l.other ? [{ d: 'Other deductions', amt: l.other }] : []));
    const F = ['basic', 'allow', 'gross', 'nssf', 'paye', 'heslb', 'net', 'erNssf', 'sdl', 'wcf'];
    return { add: active.filter(k => !on.includes(k)), drop: on.filter(k => !active.includes(k)),
      changed: run.lines.filter(l => active.includes(l.k) && (() => { const x = payLine(P.emp[l.k], keep(l)); return F.some(f => (x[f] || 0) !== (l[f] || 0)); })()).map(l => l.k) };
  },
  // Rebuild a DRAFT payroll from the pay records as they are now, keeping the deductions already entered
  // for each employee. Approved, paid or reversed payrolls never change here (reverse and correct those).
  refreshRun(runId) {
    if (!this.canPayrollAdmin()) return 'The GM prepares the payroll';
    const P = this.pr(), run = P.runs.find(r => r.id === runId); if (!run) return 'Not found';
    if (run.st !== 'draft') return 'Only a draft payroll can be refreshed. To change it, send it back or reverse it';
    const old = {}; run.lines.forEach(l => { old[l.k] = Array.isArray(l.deds) ? l.deds : (l.other ? [{ d: 'Other deductions', amt: l.other }] : []); });
    const lines = Object.keys(P.emp).filter(k => P.emp[k].active !== false).map(k => Object.assign({ k }, payLine(P.emp[k], old[k])));
    if (!lines.length) return 'Add pay records first';
    const neg = lines.find(l => l.net < 0); if (neg) return 'Deductions for ' + this.av(neg.k).n + ' are more than the pay · change them first';
    const g = this.draftGaps(run);
    this.updateRun(runId, { lines, refreshed: { by: this.me().k, at: dayKey(0) + ' ' + this.now() } });
    this.toast(monthLabel(run.month) + ' draft refreshed · ' + lines.length + ' employees' + (g.add.length ? ' · ' + g.add.length + ' added' : '') + (g.drop.length ? ' · ' + g.drop.length + ' removed' : '') + (g.changed.length ? ' · ' + g.changed.length + ' updated' : ''));
    return '';
  },
  // A run id that is free: PAY202612, then PAY202612-2, -3 … for corrected payrolls of the same month.
  payRunId(month) {
    const base = 'PAY' + month.replace('-', ''), ids = this.pr().runs.map(r => r.id);
    let id = base, i = 1; while (ids.includes(id)) id = base + '-' + (++i);
    return id;
  },
  // The salary payment of a paid run in the cash book (older runs did not keep its id: matched on the details).
  payRunLedger(run) {
    const L = this.state.ledger || [], net = sumBy(run.lines, 'net');
    return (run.paid && run.paid.lg && L.find(l => l.id === run.paid.lg)) ||
      L.find(l => !l.void && l.dir === 'out' && l.cat === 'Salaries' && l.party === 'Staff payroll · ' + monthLabel(run.month) && l.ref === (run.paid || {}).ref && l.amt === net) || null;
  },
  // Reverse a payroll that was made wrongly, at any stage. The run stays on record (marked reversed, with who,
  // when and why); if it was paid, its salary payment is voided in the cash book so the books balance, and the
  // payslips are withdrawn. With redo, a new draft for the same month is made at once from the pay records,
  // keeping the deductions that were entered, ready to correct and approve again.
  reverseRun(runId, why, redo) {
    if (!this.canPayrollAdmin()) return 'The GM or Management reverses a payroll';
    const P = this.pr(), run = P.runs.find(r => r.id === runId); if (!run) return 'Not found';
    if (run.st === 'reversed') return 'This payroll is already reversed';
    why = String(why || '').trim(); if (why.length < 5) return 'Say what was wrong (at least 5 characters)';
    const me = this.me().k, today = dayKey(0), stamp = { by: me, at: today + ' ' + this.now(), why, was: run.st };
    const paid = run.st === 'paid', lg = paid ? this.payRunLedger(run) : null;
    if (lg) this.setState(x => ({ ledger: (x.ledger || []).map(l => (l.id === lg.id ? Object.assign({}, l, { void: { by: me, at: stamp.at, why: 'Payroll reversed · ' + why } }) : l)) }));
    let next = null;
    if (redo) {
      const old = {}; run.lines.forEach(l => { old[l.k] = l.deds || []; });
      const lines = Object.keys(P.emp).filter(k => P.emp[k].active !== false).map(k => Object.assign({ k }, payLine(P.emp[k], old[k])));
      if (lines.length) next = { id: this.payRunId(run.month), month: run.month, lines, st: 'draft', by: me, at: today, fix: run.id, note: 'Correcting the reversed payroll: ' + why };
    }
    const runs = P.runs.map(r => (r.id === runId ? Object.assign({}, r, { st: 'reversed', rev: Object.assign(stamp, lg ? { lg: lg.id } : {}, next ? { redo: next.id } : {}) }) : r));
    this.setState({ payroll: Object.assign({}, P, { runs: next ? [next, ...runs] : runs }) });
    const other = (this.state.role || 'ceo') === 'gm' ? this.ROLES.ceo.k : this.ROLES.gm.k;
    if (other !== me) this.remind(other, 'Payroll reversed · ' + monthLabel(run.month), 'payroll', 'wallet', why + (paid ? ' · salary payment voided in the cash book' : ''));
    if (paid) run.lines.forEach(l => { if (l.k !== me) this.notify({ to: l.k, ic: 'wallet', t: 'Payslip withdrawn · ' + monthLabel(run.month), s: 'A corrected payslip will follow', go: 'payslips' }); });
    this.toast(monthLabel(run.month) + ' payroll reversed' + (lg ? ' · payment voided in the cash book' : '') + (next ? ' · new draft ready to correct' : ''));
    return '';
  },
  // The GM's deduction lines for one employee on a draft payroll: each with a description and an amount.
  setDeductions(runId, k, list) {
    if (!this.canPayrollAdmin()) return 'The GM sets the deductions';
    const P = this.pr(), run = P.runs.find(r => r.id === runId); if (!run || run.st !== 'draft') return 'Only a draft payroll can change';
    const clean = (list || []).map(d => ({ d: String(d.d || '').trim(), amt: Math.round(+d.amt || 0) })).filter(d => d.amt > 0 || d.d);
    if (clean.some(d => d.amt > 0 && !d.d)) return 'Describe every deduction';
    if (clean.some(d => d.d && !(d.amt > 0))) return 'Enter an amount for every deduction';
    const line = run.lines.find(l => l.k === k); if (!line) return 'Not on this payroll';
    const next = Object.assign({ k }, payLine(P.emp[k] || line, clean));
    if (next.net < 0) return 'Deductions are more than the pay';
    this.setState({ payroll: Object.assign({}, P, { runs: P.runs.map(r => (r.id === runId ? Object.assign({}, r, { lines: r.lines.map(l => (l.k === k ? next : l)) }) : r)) }) });
    this.toast('Deductions saved · ' + this.av(k).n);
    return '';
  },
  updateRun(runId, patch) { const P = this.pr(); this.setState({ payroll: Object.assign({}, P, { runs: P.runs.map(r => (r.id === runId ? Object.assign({}, r, patch) : r)) }) }); },
  // GM approves and sends to Management; Management approves; Finance pays.
  approveRun(runId) {
    const role = this.state.role || 'ceo', run = this.pr().runs.find(r => r.id === runId); if (!run) return 'Not found';
    const at = { by: this.me().k, at: dayKey(0) + ' ' + this.now() }, net = this.fmtT(sumBy(run.lines, 'net'));
    if (run.st === 'draft' && role === 'gm') {
      this.updateRun(runId, { st: 'mgmt', gm: at });
      this.remind(this.ROLES.ceo.k, 'Payroll to approve · ' + monthLabel(run.month), 'payroll', 'wallet', run.lines.length + ' employees · net ' + net);
      this.toast('Approved · sent to Management'); return '';
    }
    if ((run.st === 'mgmt' || run.st === 'draft') && role === 'ceo') {
      this.updateRun(runId, { st: 'approved', gm: run.gm || at, mgmt: at });
      this.remind(this.ROLES.gm.k, 'Payroll approved: pay salaries · ' + monthLabel(run.month), 'payroll', 'wallet', 'Net ' + net);
      this.toast('Payroll approved · ready to pay'); return '';
    }
    return 'Not waiting for you';
  },
  returnRun(runId, note) {
    const run = this.pr().runs.find(r => r.id === runId); if (!run) return 'Not found';
    if ((this.state.role || 'ceo') !== 'ceo' || run.st !== 'mgmt') return 'Not waiting for you';
    if (!(note || '').trim()) return 'Say what should change';
    this.updateRun(runId, { st: 'draft', note: note.trim(), gm: null });
    this.remind(this.ROLES.gm.k, 'Payroll sent back · ' + monthLabel(run.month), 'payroll', 'wallet', note.trim());
    this.toast('Sent back to the GM'); return '';
  },
  // The GM or Management records the payment: net salaries go into the cash book; statutory amounts
  // become this month's payments due for Finance (totals only, no individual salaries).
  payRun(runId, ref) {
    const run = this.pr().runs.find(r => r.id === runId); if (!run) return 'Not found';
    if (!this.canPayrollAdmin()) return 'The GM or Management records the salary payment';
    if (run.st !== 'approved') return 'The payroll must be approved by the GM and Management first';
    if (!(ref || '').trim()) return 'Enter the bank reference';
    const net = sumBy(run.lines, 'net'), today = dayKey(0), lg = 'LG' + Date.now().toString(36);
    this.setState(x => ({ ledger: [{ id: lg, at: today, dir: 'out', amt: net, cat: 'Salaries', party: 'Staff payroll · ' + monthLabel(run.month), p: '', method: 'Bank', ref: ref.trim(), by: this.me().k }, ...(x.ledger || [])] }));
    const due = { paye: sumBy(run.lines, 'paye') + sumBy(run.lines, 'sdl'), nssf: sumBy(run.lines, 'nssf') + sumBy(run.lines, 'erNssf'), wcf: sumBy(run.lines, 'wcf'), heslb: sumBy(run.lines, 'heslb') };
    this.updateRun(runId, { st: 'paid', paid: { by: this.me().k, at: today, ref: ref.trim(), lg }, due });
    run.lines.forEach(l => { if (l.k !== this.me().k) this.notify({ to: l.k, ic: 'wallet', t: 'Salary paid · ' + monthLabel(run.month), s: 'Net ' + this.fmtT(l.net) + ' · your payslip is ready', go: 'payslips' }); });
    [this.ROLES.gm.k, this.ROLES.ceo.k].forEach(k => this.remind(k, 'Salaries paid · ' + monthLabel(run.month), 'payroll', 'check', 'Net ' + this.fmtT(net) + ' · ref ' + ref.trim()));
    this.toast('Salaries paid · ' + this.fmtT(net) + ' recorded in the cash book');
    return '';
  },
  // A printable payslip.
  printPayslip(runId, k) {
    const run = this.pr().runs.find(r => r.id === runId), l = run && run.lines.find(x => x.k === k); if (!l) return;
    const e = this.pr().emp[k] || {}, st = (this.state.staff || []).find(p => p.k === k) || {}, n = v => Math.round(v).toLocaleString('en-US');
    const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const row = (a, b, strong) => `<tr${strong ? ' class=s' : ''}><td>${a}</td><td class=r>${b}</td></tr>`;
    const html = `<!doctype html><html><head><meta charset=utf-8><title>Payslip · ${esc(this.av(k).n)} · ${monthLabel(run.month)}</title>
<style>body{font:13px/1.5 Arial,sans-serif;color:#17152A;background:#EEEAF4;margin:0}.p{width:180mm;margin:16px auto;background:#fff;padding:14mm}h1{margin:0;color:#2B1459;font-size:22px;letter-spacing:.1em}
.top{display:flex;justify-content:space-between;align-items:center}.top img{height:42px}.g{display:grid;grid-template-columns:1fr 1fr;gap:4px 20px;margin:16px 0;padding:12px;background:#F7F5FB;border-radius:8px}
.g span{color:#6E6A7C}table{width:100%;border-collapse:collapse;margin-top:8px}td{padding:7px 4px;border-bottom:1px solid #EEEAF4}.r{text-align:right}.s td{font-weight:700;border-top:2px solid #2B1459}
h3{margin:18px 0 4px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#8A7239}.net{margin-top:16px;padding:14px;border-radius:10px;background:#2B1459;color:#fff;display:flex;justify-content:space-between;font-size:18px;font-weight:800}
.bar{position:fixed;top:12px;right:12px}.bar button{padding:9px 16px;border:none;border-radius:9px;background:#2B1459;color:#fff;font-weight:600}@media print{.bar{display:none}body{background:#fff}.p{margin:0}}</style></head><body>
<div class=bar><button onclick="print()">Print / Save PDF</button></div><div class=p>
<div class=top><img src="${location.origin}/brand/trinity-logo-full.png" alt=""><div><h1>PAYSLIP</h1><div>${monthLabel(run.month)}</div></div></div>
<div class=g><span>Employee</span><b>${esc(this.av(k).n)}</b><span>Position</span><b>${esc(st.role || '')}</b><span>NSSF no.</span><b>${esc(e.nssfNo || '—')}</b><span>TIN</span><b>${esc(e.tin || '—')}</b><span>Bank</span><b>${esc([e.bank, e.acc].filter(Boolean).join(' · ') || '—')}</b><span>Paid on</span><b>${esc(run.paid ? run.paid.at : '')}</b></div>
<h3>Earnings</h3><table>${row('Basic salary', n(l.basic))}${row('Allowances', n(l.allow))}${row('Gross pay', n(l.gross), true)}</table>
<h3>Deductions</h3><table>${l.nssf ? row('NSSF (10%)', n(l.nssf)) : ''}${l.paye ? row('PAYE', n(l.paye)) : ''}${l.heslb ? row('HESLB loan (15%)', n(l.heslb)) : ''}${(l.deds && l.deds.length ? l.deds : (l.other ? [{ d: 'Other deductions', amt: l.other }] : [])).map(d => row(esc(d.d), n(d.amt))).join('')}${row('Total deductions', n(l.nssf + l.paye + l.heslb + l.other), true)}</table>
<div class=net><span>Net pay</span><span>TZS ${n(l.net)}</span></div>
<p style="color:#6E6A7C;font-size:11px;margin-top:14px">TRINITY MARK SOLUTIONS LIMITED · P.O. Box 15617, Dar es Salaam</p></div></body></html>`;
    const w = window.open('', '_blank'); if (!w) { this.toast('Allow pop-ups to open the payslip'); return; }
    w.document.open(); w.document.write(html); w.document.close();
  }
};

export function payrollVals(s) {
  const P = this.pr(), role = s.role || 'ceo', me = this.me().k, f = this.fmtT.bind(this);
  const mySlips = P.runs.filter(r => r.st === 'paid' && r.lines.some(l => l.k === me)).map(r => { const l = r.lines.find(x => x.k === me); return { id: r.id, month: monthLabel(r.month), net: f(l.net), gross: f(l.gross), open: () => this.printPayslip(r.id, me) }; });
  if (!this.canSeePayroll()) return { PAY: { slipsOnly: true, mySlips } };
  const staff = (s.staff || []).filter(p => p.k !== this.ROLES.ceo.k);
  const keys = [...new Set([this.ROLES.gm.k, ...staff.map(p => p.k), ...Object.keys(P.emp)])].filter(k => k !== this.ROLES.ceo.k);
  const emps = keys.map(k => { const e = P.emp[k], a = this.av(k), st = (s.staff || []).find(p => p.k === k) || {}; const l = e ? payLine(e) : null;
    return { k, n: a.n, i: a.i, c: a.c, ph: a.ph, role: st.role || (k === this.ROLES.gm.k ? 'General Manager' : ''), has: !!e, e: e || { basic: '', allow: '', heslb: false, nssf: false, paye: false, sdl: false, wcf: false, bank: '', acc: '', nssfNo: '', tin: '' }, stat: e ? STAT.filter(([k]) => e[k]).map(x => x[1].split(' ')[0]).join(' · ') || 'No statutory deductions' : '', gross: l ? f(l.gross) : '—', net: l ? f(l.net) : '—', save: x => this.setEmployee(k, x) }; });
  const runs = P.runs.map(r => {
    const T = k => sumBy(r.lines, k);
    return { id: r.id, month: monthLabel(r.month), st: r.st, stl: { draft: 'Draft · GM', mgmt: 'Waiting for Management', approved: 'Approved · record the payment', paid: 'Paid', reversed: 'Reversed' }[r.st], note: r.note || '', fix: r.fix || '',
      rev: r.rev ? this.av(r.rev.by).n + ' · ' + r.rev.at + ' · ' + r.rev.why + (r.rev.lg ? ' · salary payment voided in the cash book' : '') + (r.rev.redo ? ' · corrected in ' + r.rev.redo : '') : '',
      canReverse: r.st !== 'reversed' && this.canPayrollAdmin(), reverse: (why, redo) => this.reverseRun(r.id, why, redo),
      gm: r.gm ? this.av(r.gm.by).n + ' · ' + r.gm.at : '', mgmt: r.mgmt ? this.av(r.mgmt.by).n + ' · ' + r.mgmt.at : '', paid: r.paid ? this.av(r.paid.by).n + ' · ' + r.paid.at + ' · ref ' + r.paid.ref : '',
      totals: { gross: f(T('gross')), nssf: f(T('nssf')), paye: f(T('paye')), heslb: f(T('heslb')), other: f(T('other')), net: f(T('net')), erNssf: f(T('erNssf')), sdl: f(T('sdl')), wcf: f(T('wcf')), cost: f(T('gross') + T('erNssf') + T('sdl') + T('wcf')) },
      lines: r.lines.map(l => Object.assign({ n: this.av(l.k).n, i: this.av(l.k).i, c: this.av(l.k).c }, Object.fromEntries(['basic', 'allow', 'gross', 'nssf', 'paye', 'heslb', 'other', 'net'].map(k => [k + 'T', f(l[k])])), { k: l.k, otherN: l.other, deds: l.deds || (l.other ? [{ d: 'Other deductions', amt: l.other }] : []), setDeds: list => this.setDeductions(r.id, l.k, list), slip: () => this.printPayslip(r.id, l.k) })),
      canEdit: r.st === 'draft' && this.canPayrollAdmin(),
      gaps: (g => ({ n: g.add.length + g.drop.length + g.changed.length, add: g.add.map(k => this.av(k).n), drop: g.drop.map(k => this.av(k).n), changed: g.changed.map(k => this.av(k).n) }))(this.draftGaps(r)),
      refresh: () => this.refreshRun(r.id),
      canApprove: (r.st === 'draft' && role === 'gm') || ((r.st === 'mgmt' || r.st === 'draft') && role === 'ceo'), canReturn: r.st === 'mgmt' && role === 'ceo', canPay: r.st === 'approved' && this.canPayrollAdmin(),
      approve: () => this.approveRun(r.id), sendBack: n => this.returnRun(r.id, n), pay: ref => this.payRun(r.id, ref) };
  });
  const month = dayKey(0).slice(0, 7);
  // Draft payrolls that no longer match the pay records (e.g. employees added after the draft was made).
  // The payroll page refreshes them automatically when the GM or Management opens it.
  const stale = this.canPayrollAdmin() ? P.runs.filter(r => r.st === 'draft').map(r => ({ r, g: this.draftGaps(r) })).filter(x => x.g.add.length + x.g.drop.length + x.g.changed.length) : [];
  const draftSig = stale.map(x => x.r.id + ':' + [...x.g.add, '|', ...x.g.drop, '|', ...x.g.changed].join(',')).join(';');
  const syncDrafts = () => stale.map(x => this.refreshRun(x.r.id)).filter(Boolean).join(' · ');
  return { PAY: { draftSig, syncDrafts, admin: this.canPayrollAdmin(), emps, runs, mySlips, thisMonth: monthLabel(month), hasThisMonth: P.runs.some(r => r.month === month && r.st !== 'reversed'), prepare: () => this.prepareRun(month), missing: emps.filter(e => !e.has).length } };
}
