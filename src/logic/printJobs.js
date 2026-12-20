// Printing jobs: Creative (or Management) assigns print work straight to the Printing team.
// Each job: project, a short description, date, quantity, measures, cost, and an optional costs file
// (Excel of materials and expenses). New → Ongoing (work that runs past a day) → Done ✅.
// Mixed into TrinityApp, so `this` is the app. Stored in the synced `printJobs` collection.
import { dayKey } from './seed';

export const PJ_ST = { new: 'New', ongoing: 'Ongoing', done: 'Done ✅' };
export const PJ_FILE_MAX = 10 * 1048576;
export const pjFileProblem = f => !f ? '' : !/\.(xlsx|xls|xlsm|csv|ods|pdf|png|jpe?g|webp)$/i.test(f.name || '') ? 'Attach an Excel file (or a PDF / photo)' : (f.size || 0) > PJ_FILE_MAX ? 'The file is too big (10 MB at most)' : '';
const num = v => { const n = +String(v == null ? '' : v).replace(/[^\d.]/g, ''); return isFinite(n) && n > 0 ? n : 0; };

export const printJobMethods = {
  pjs() { return this.state.printJobs || []; },
  // Who may give work to Printing: Management, the GM, the PA and the Creative department.
  canAssignPrint() { const k = this.me().k; return this.projTop() || this.deptOf(k) === 'creative' || (this.state.role || 'ceo') === 'creative'; },
  inPrinting() { return (this.state.role || 'ceo') === 'production' || this.deptOf(this.me().k) === 'production'; },
  printTeam() { return this.teamOf('production'); },
  patchPj(id, p) { this.setState(x => ({ printJobs: (x.printJobs || []).map(j => j.id === id ? Object.assign({}, j, p) : j) })); },
  // Creative / Management assign a job; a Printing person may also record a job they received from Creative.
  addPrintJob(f) {
    const me = this.me().k, assign = this.canAssignPrint(), mine = this.inPrinting();
    if (!assign && !mine) return 'Only Creative or Management can give work to Printing';
    const desc = (f.desc || '').trim(); if (!desc) return 'Write a short description of the job';
    const who = assign ? f.who : me; if (!who) return 'Choose who in Printing does it';
    const p = f.p ? this.proj(f.p) : null;
    const j = { id: 'PJ' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), p: f.p || '', pn: p && p.name ? p.client + ' · ' + p.name : (f.pn || '').trim(), desc,
      date: f.date || dayKey(0), qty: num(f.qty), measures: (f.measures || '').trim(), cost: num(f.cost), who, by: assign ? me : (f.from || ''), st: 'new', files: [], at: dayKey(0), log: [{ by: me, at: dayKey(0), t: assign ? 'Assigned' : 'Recorded as received' }] };
    if (!j.pn) return 'Choose the project (or type its name)';
    this.setState(x => ({ printJobs: [j, ...(x.printJobs || [])] }));
    if (who !== me) this.notify({ to: who, ic: 'printer', t: 'Print job for you: ' + desc, s: j.pn + (j.qty ? ' · ' + j.qty + ' pcs' : '') + ' · from ' + this.me().n, go: 'printjobs' });
    this.toast(assign && who !== me ? 'Sent to ' + this.av(who).n : 'Job recorded');
    return '';
  },
  // The person doing the job (or whoever assigned it, or Management) updates the details while it is open.
  editPrintJob(id, f) {
    const j = this.pjs().find(x => x.id === id); if (!j) return 'Job not found';
    const me = this.me().k; if (j.who !== me && j.by !== me && !this.projTop()) return 'Only the people on this job can change it';
    const p = {}; if (f.desc != null) { if (!String(f.desc).trim()) return 'Write a short description of the job'; p.desc = String(f.desc).trim(); }
    if (f.qty != null) p.qty = num(f.qty); if (f.cost != null) p.cost = num(f.cost); if (f.measures != null) p.measures = String(f.measures).trim(); if (f.date) p.date = f.date;
    this.patchPj(id, p); return '';
  },
  async attachPrintFile(id, file) {
    const j = this.pjs().find(x => x.id === id); if (!j) return 'Job not found';
    const bad = pjFileProblem({ name: file.name, size: file.size }); if (bad) return bad;
    let info; try { info = await this.storeFile(file); } catch (e) { return 'Upload failed · ' + (e.message || e); }
    const cur = this.pjs().find(x => x.id === id) || j;
    this.patchPj(id, { files: [...(cur.files || []), { name: info.name, size: info.size || 0, mime: info.mime || '', url: info.url, path: info.path, at: dayKey(0), by: this.me().k }] });
    return '';
  },
  movePrintJob(id, st) {
    const j = this.pjs().find(x => x.id === id); if (!j || !PJ_ST[st]) return 'Job not found';
    const me = this.me().k; if (j.who !== me && !this.projTop() && !(this.inPrinting() && this.isManagerOf('production'))) return 'Only the person doing the job can move it';
    if (j.st === st) return '';
    this.patchPj(id, { st, doneAt: st === 'done' ? dayKey(0) : '', log: [...(j.log || []), { by: me, at: dayKey(0), t: PJ_ST[st] }] });
    if (st === 'done' && j.by && j.by !== me) this.notify({ to: j.by, ic: 'check', t: 'Print job done: ' + j.desc, s: j.pn + ' · by ' + this.me().n, go: 'printjobs' });
    return '';
  }
};

export function printJobVals(s) {
  const me = this.me().k, assign = this.canAssignPrint(), printing = this.inPrinting(), lead = printing && this.isManagerOf('production');
  if (!assign && !printing) return { PJ: null };
  const seeAll = assign || lead;
  const list = (s.printJobs || []).filter(j => seeAll || j.who === me);
  const t = r => () => { const m = r(); if (m) this.toast(m); };
  const row = j => ({ id: j.id, desc: j.desc, pn: j.pn, date: j.date, qty: j.qty || '', measures: j.measures || '', cost: j.cost ? this.fmtT(j.cost) : '', costN: j.cost || '', st: j.st, status: PJ_ST[j.st],
    who: this.av(j.who).n, by: j.by ? this.av(j.by).n : '', doneAt: j.doneAt || '',
    mine: j.who === me, canEdit: j.st !== 'done' && (j.who === me || j.by === me || this.projTop()),
    canMove: j.who === me || this.projTop() || lead,
    start: t(() => this.movePrintJob(j.id, 'ongoing')), done: t(() => this.movePrintJob(j.id, 'done')), reopen: t(() => this.movePrintJob(j.id, 'ongoing')),
    save: f => this.editPrintJob(j.id, f), attach: file => this.attachPrintFile(j.id, file),
    files: (j.files || []).map(f => ({ name: f.name, open: () => this.openDoc({ n: f.name, url: f.url, path: f.path, mime: f.mime }) })) });
  const by = st => list.filter(j => j.st === st).map(row);
  const projects = (s.projects || []).map(p => ({ v: p.id, l: p.client + ' · ' + p.name }));
  const team = this.printTeam().map(k => ({ v: k, l: this.av(k).n }));
  const creative = this.teamOf('creative').map(k => ({ v: k, l: this.av(k).n }));
  return { PJ: { assign, printing, lead, me, team, creative, projects, fileProblem: pjFileProblem, add: f => this.addPrintJob(f),
    cols: [{ k: 'new', l: 'New', list: by('new') }, { k: 'ongoing', l: 'Ongoing', list: by('ongoing') }, { k: 'done', l: 'Done ✅', list: by('done').slice(0, 30) }] } };
}
