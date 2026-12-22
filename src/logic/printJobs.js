// Printing desk: the Printing department's own job board.
// A job card: project (or customer), what to print, quantity, measures, due date, cost, material used, wastage
// and an optional Excel of materials and expenses. One main button moves it on, step by step:
// Receive → Printing → Finishing → Ready → Delivered ✅. Lists: To do · Ongoing · Ready · Done ✅.
// Printing owns it; Creative, Client Service and Management can send a job in (it lands with the Printing head).
// Mixed into TrinityApp, so `this` is the app. Stored in the synced `printJobs` collection.
import { dayKey } from './seed';

export const PJ_ST = { new: 'Waiting to receive', received: 'Received', printing: 'Printing', finishing: 'Finishing', ready: 'Ready', done: 'Delivered ✅' };
// The one main button: its label and the step it moves the job to. (Older 'ongoing' jobs count as printing.)
export const PJ_NEXT = { new: ['Receive', 'received'], received: ['Start printing', 'printing'], printing: ['Finishing', 'finishing'], ongoing: ['Finishing', 'finishing'], finishing: ['Ready', 'ready'], ready: ['Delivered ✅', 'done'] };
const COLS = [['todo', 'To do', ['new', 'received']], ['ongoing', 'Ongoing', ['printing', 'ongoing', 'finishing']], ['ready', 'Ready', ['ready']], ['done', 'Done ✅', ['done']]];
const stName = st => PJ_ST[st] || (st === 'ongoing' ? 'Printing' : st);
export const PJ_FILE_MAX = 10 * 1048576;
export const pjFileProblem = f => !f ? '' : !/\.(xlsx|xls|xlsm|csv|ods|pdf|png|jpe?g|webp)$/i.test(f.name || '') ? 'Attach an Excel file (or a PDF / photo)' : (f.size || 0) > PJ_FILE_MAX ? 'The file is too big (10 MB at most)' : '';
const num = v => { const n = +String(v == null ? '' : v).replace(/[^\d.]/g, ''); return isFinite(n) && n > 0 ? n : 0; };
const days = (a, b) => Math.max(0, Math.round((new Date(b) - new Date(a)) / 86400000));

export const printJobMethods = {
  pjs() { return this.state.printJobs || []; },
  inPrinting() { return (this.state.role || 'ceo') === 'production' || this.deptOf(this.me().k) === 'production'; },
  // Who may send a job to Printing (besides Printing itself).
  canSendPrint() { const r = this.state.role || 'ceo', d = this.deptOf(this.me().k); return this.projTop() || ['creative', 'clientservice'].includes(r) || ['creative', 'clientservice'].includes(d); },
  printHead() { return this.managerOf('production') || this.ROLES.production.k; },
  printTeam() { return this.teamOf('production'); },
  patchPj(id, p) { this.setState(x => ({ printJobs: (x.printJobs || []).map(j => j.id === id ? Object.assign({}, j, p) : j) })); },
  addPrintJob(f) {
    const me = this.me().k, inP = this.inPrinting();
    if (!inP && !this.canSendPrint()) return 'Only Printing, Creative, Client Service or Management add print jobs';
    const desc = (f.desc || '').trim(); if (!desc) return 'Write what to print';
    const p = f.p ? (this.state.projects || []).find(x => x.id === f.p) : null;
    const pn = p ? p.client + ' · ' + p.name : (f.pn || '').trim();
    if (!pn) return 'Choose the project or write the customer';
    // Printing staff take it themselves (the head may give it to someone); anyone else sends it to the Printing head.
    const who = inP ? (f.who || me) : this.printHead();
    const j = { id: 'PJ' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), p: p ? p.id : '', pn, desc,
      date: dayKey(0), due: f.due || '', qty: num(f.qty), measures: (f.measures || '').trim(), cost: num(f.cost), who, by: me, st: inP ? 'received' : 'new', files: f.file ? [f.file] : [], at: dayKey(0), log: [{ by: me, at: dayKey(0), t: 'Added' }] };
    this.setState(x => ({ printJobs: [j, ...(x.printJobs || [])] }));
    if (who !== me) this.notify({ to: who, ic: 'printer', t: 'New print job: ' + desc, s: pn + (j.qty ? ' · ' + j.qty + ' pcs' : '') + ' · from ' + this.me().n, go: 'printjobs' });
    this.toast(who !== me ? 'Sent to ' + this.av(who).n : 'Job added');
    return '';
  },
  editPrintJob(id, f) {
    const j = this.pjs().find(x => x.id === id); if (!j) return 'Job not found';
    if (!this.inPrinting() && j.by !== this.me().k && !this.projTop()) return 'Only Printing can change this job';
    const p = {};
    if (f.desc != null) { if (!String(f.desc).trim()) return 'Write what to print'; p.desc = String(f.desc).trim(); }
    if (f.qty != null) p.qty = num(f.qty); if (f.cost != null) p.cost = num(f.cost);
    if (f.measures != null) p.measures = String(f.measures).trim(); if (f.due != null) p.due = f.due;
    if (f.material != null) p.material = String(f.material).trim(); if (f.waste != null) p.waste = String(f.waste).trim();
    if (f.who && this.printTeam().includes(f.who)) p.who = f.who;
    this.patchPj(id, p); return '';
  },
  async attachPrintFile(id, file) {
    const bad = pjFileProblem({ name: file.name, size: file.size }); if (bad) return bad;
    let info; try { info = await this.storeFile(file); } catch (e) { return 'Upload failed · ' + (e.message || e); }
    const f = { name: info.name, size: info.size || 0, mime: info.mime || '', url: info.url, path: info.path, at: dayKey(0), by: this.me().k };
    if (!id) return f;
    const cur = this.pjs().find(x => x.id === id); if (!cur) return 'Job not found';
    this.patchPj(id, { files: [...(cur.files || []), f] });
    return '';
  },
  // The one main button: moves the job to its next step. `back` undoes the last step.
  stepPrintJob(id, back) {
    const j = this.pjs().find(x => x.id === id); if (!j) return 'Job not found';
    if (!this.inPrinting() && !this.projTop()) return 'Only Printing moves jobs';
    const prev = { received: 'new', printing: 'received', ongoing: 'received', finishing: 'printing', ready: 'finishing', done: 'ready' };
    const st = back ? prev[j.st] : (PJ_NEXT[j.st] || [])[1]; if (!st) return '';
    const me = this.me().k, p = { st, log: [...(j.log || []), { by: me, at: dayKey(0), t: (back ? 'Back to ' : '') + stName(st) }] };
    if (st === 'printing' && !j.started) p.started = dayKey(0);
    p.doneAt = st === 'done' ? dayKey(0) : '';
    this.patchPj(id, p);
    if (!back && j.by && j.by !== me && ['received', 'ready', 'done'].includes(st)) this.notify({ to: j.by, ic: st === 'done' ? 'check' : 'printer', t: (st === 'received' ? 'Print job received: ' : st === 'ready' ? 'Print job ready: ' : 'Print job delivered ✅ ') + j.desc, s: j.pn + ' · by ' + this.me().n, go: 'printjobs' });
    if (!back) this.toast(stName(st) + ' · ' + j.desc);
    return '';
  },
  movePrintJob(id, st) { // kept for older callers: walks the steps until it reaches `st`
    for (let k = 0; k < 6; k++) { const j = this.pjs().find(x => x.id === id); if (!j) return 'Job not found'; if (j.st === st || (st === 'ongoing' && ['printing', 'ongoing'].includes(j.st))) return ''; const m = this.stepPrintJob(id); if (m) return m; }
    return '';
  },
  // Today in one line, sent to the Printing head and the GM (the daily production log).
  sendPrintDay() {
    const today = dayKey(0), all = this.pjs();
    const done = all.filter(j => j.doneAt === today), going = all.filter(j => ['printing', 'ongoing', 'finishing'].includes(j.st)), ready = all.filter(j => j.st === 'ready');
    const s = 'Delivered ' + done.length + (done.length ? ' (' + done.map(j => j.desc).slice(0, 4).join(', ') + ')' : '') + ' · in production ' + going.length + ' · ready ' + ready.length;
    [...new Set([this.printHead(), this.ROLES.gm.k])].filter(k => k && k !== this.me().k).forEach(to => this.notify({ to, ic: 'printer', t: 'Printing today · ' + this.me().n, s, go: 'printjobs' }));
    this.toast('Today’s report sent');
    return s;
  },
  // The month's jobs as an Excel file, for reporting.
  printReportRows(month) {
    const head = ['Date', 'Project / customer', 'Job', 'Quantity', 'Measures', 'Material', 'Wastage', 'Cost (TZS)', 'Done by', 'Step', 'Delivered', 'Days'];
    const rows = this.pjs().filter(j => (j.date || '').slice(0, 7) === month).sort((a, b) => (a.date < b.date ? -1 : 1))
      .map(j => [j.date, j.pn, j.desc, j.qty || '', j.measures || '', j.material || '', j.waste || '', j.cost || 0, this.av(j.who).n, stName(j.st), j.doneAt || '', j.doneAt ? days(j.started || j.date, j.doneAt) + 1 : '']);
    const total = rows.reduce((a, r) => a + (+r[7] || 0), 0);
    return [head, ...rows, [], ['Total', '', rows.length + ' jobs', '', '', '', '', total]];
  },
  async exportPrintReport(month) {
    const rows = this.printReportRows(month);
    try {
      const XLSX = await import('xlsx');
      const ws = XLSX.utils.aoa_to_sheet(rows); ws['!cols'] = [{ wch: 11 }, { wch: 30 }, { wch: 34 }, { wch: 9 }, { wch: 16 }, { wch: 18 }, { wch: 10 }, { wch: 12 }, { wch: 18 }, { wch: 13 }, { wch: 11 }, { wch: 6 }];
      const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Printing ' + month);
      XLSX.writeFile(wb, 'Trinity Printing report ' + month + '.xlsx');
    } catch (e) { this.toast('Could not create the Excel file'); }
    return rows;
  }
};

export function printJobVals(s) {
  const inP = this.inPrinting(), send = this.canSendPrint();
  if (!inP && !send) return { PJ: null };
  const me = this.me().k, head = this.printHead() === me, today = dayKey(0), month = today.slice(0, 7);
  // Printing staff see their own jobs; the head, senders and Management see the whole board.
  const all = s.printJobs || [], list = inP && !head && !this.projTop() ? all.filter(j => j.who === me) : all;
  const t = r => () => { const m = r(); if (m) this.toast(m); };
  const can = inP || this.projTop();
  const row = j => {
    const late = j.st !== 'done' && j.due && j.due < today, going = ['printing', 'ongoing', 'finishing'].includes(j.st);
    const day = going ? days(j.started || j.date, today) + 1 : 0, nx = PJ_NEXT[j.st];
    return { id: j.id, desc: j.desc, pn: j.pn, qty: j.qty || '', measures: j.measures || '', due: j.due || '', cost: j.cost ? this.fmtT(j.cost) : '', costN: j.cost || '',
      material: j.material || '', waste: j.waste || '', st: j.st, step: stName(j.st), who: this.av(j.who).n, whoK: j.who, by: j.by && j.by !== j.who ? this.av(j.by).n : '', doneAt: j.doneAt || '', late, day,
      main: can && nx ? { l: nx[0], go: t(() => this.stepPrintJob(j.id)) } : null,
      undo: can && j.st !== 'new' && j.st !== 'received' ? t(() => this.stepPrintJob(j.id, true)) : null,
      canEdit: inP || j.by === me || this.projTop(), save: f => this.editPrintJob(j.id, f), attach: file => this.attachPrintFile(j.id, file),
      files: (j.files || []).map(f => ({ name: f.name, open: () => this.openDoc({ n: f.name, url: f.url, path: f.path, mime: f.mime }) })) };
  };
  const cols = COLS.map(([k, l, sts]) => ({ k, l, list: list.filter(j => sts.includes(j.st)).map(row) }));
  cols[3].list = cols[3].list.slice(0, 20);
  return { PJ: { inP, head, month,
    projects: (s.projects || []).map(p => ({ v: p.id, l: p.client + ' · ' + p.name })),
    team: head || this.projTop() ? this.printTeam().map(k => ({ v: k, l: this.av(k).n })) : [],
    fileProblem: pjFileProblem, add: f => this.addPrintJob(f), upload: file => this.attachPrintFile(null, file),
    report: () => this.exportPrintReport(month), sendDay: inP ? () => this.sendPrintDay() : null,
    nums: { todo: cols[0].list.length, ongoing: cols[1].list.length, ready: cols[2].list.length, doneMonth: list.filter(j => j.st === 'done' && (j.doneAt || '').slice(0, 7) === month).length },
    cols } };
}
