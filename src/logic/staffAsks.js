// Staff asks: leave, sick leave (with an optional sick allowance) and salary advance.
// Leave and sick leave go to the GM. A salary advance goes to the GM, then to Finance to pay.
// Mixed into TrinityApp, so `this` is the app. Stored in the synced `staffAsks` collection.
import { dayKey } from './seed';

export const ASK_TYPES = [{ k: 'leave', l: 'Leave' }, { k: 'sick', l: 'Sick leave' }, { k: 'advance', l: 'Salary advance' }];
const LBL = { leave: 'Leave', sick: 'Sick leave', advance: 'Salary advance' };
const STL = { gm: 'With the GM', fin: 'With Finance to pay', approved: 'Approved', paid: 'Paid', declined: 'Declined' };
const TONE = { gm: ['#FBF1DD', '#8A6414'], fin: ['#E9EFFA', '#3559A8'], approved: ['#E6F4EC', '#1F7549'], paid: ['#E6F4EC', '#1F7549'], declined: ['#FBEDEE', '#B23A46'] };

// Optional attachment (e.g. a doctor's note) on a sick leave request: an image or a PDF.
export const ASK_FILE_MAX = 5 * 1048576;
export const askFileProblem = f => !f ? '' : !(/^image\//i.test(f.mime || '') || /pdf/i.test(f.mime || '') || /\.(pdf|png|jpe?g|gif|webp|heic)$/i.test(f.name || '')) ? 'Attach a photo or a PDF' : (f.size || 0) > ASK_FILE_MAX ? 'The file is too big (5 MB at most)' : '';

export const staffAskMethods = {
  sa() { return this.state.staffAsks || []; },
  patchAsk(id, p) { this.setState(x => ({ staffAsks: (x.staffAsks || []).map(a => a.id === id ? Object.assign({}, a, p) : a) })); },
  submitStaffAsk(f) {
    const type = f.type, amt = Math.round(+f.amt || 0), reason = (f.reason || '').trim();
    if (!LBL[type]) return 'Choose what you are asking for';
    if (type === 'advance' && amt <= 0) return 'Enter the amount you need';
    if (type !== 'advance') {
      if (!f.from) return 'Choose the first day'; if (!f.to) return 'Choose the last day';
      if (f.to < f.from) return 'The last day is before the first day';
    }
    if (!reason) return 'Say the reason';
    const att = type === 'sick' && f.att && (f.att.url || f.att.path) ? f.att : null;
    if (att && askFileProblem(att)) return askFileProblem(att);
    const a = { id: 'SA' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), type, who: this.me().k, from: type === 'advance' ? '' : f.from, to: type === 'advance' ? '' : f.to, amt: type === 'sick' && amt < 0 ? 0 : amt, reason, st: 'gm', at: dayKey(0), log: [] };
    if (att) a.att = { name: att.name, size: att.size || 0, mime: att.mime || '', url: att.url, path: att.path };
    this.setState(x => ({ staffAsks: [a, ...(x.staffAsks || [])] }));
    this.notify({ to: this.ROLES.gm.k, ic: 'clock', t: LBL[type] + ' request from ' + this.me().n, s: reason + (att ? ' · file attached' : ''), go: 'requests' });
    this.toast('Sent to the GM');
    return '';
  },
  decideStaffAsk(id, yes) {
    const a = this.sa().find(x => x.id === id); if (!a || a.st !== 'gm') return 'Not waiting for the GM';
    if (this.me().k !== this.ROLES.gm.k) return 'Only the GM decides this';
    const st = !yes ? 'declined' : a.type === 'advance' ? 'fin' : 'approved';
    this.patchAsk(id, { st, log: [...a.log, { by: this.me().k, at: dayKey(0), t: yes ? 'GM approved' : 'GM declined' }] });
    this.notify({ to: a.who, ic: yes ? 'check' : 'x', t: LBL[a.type] + (yes ? ' approved' : ' declined'), s: yes && a.type === 'advance' ? 'Finance will pay you' : 'By the GM', go: 'requests' });
    if (yes && a.type === 'advance') this.notify({ to: this.ROLES.finance.k, ic: 'banknote', t: 'Salary advance to pay', s: this.av(a.who).n + ' · ' + this.fmtT(a.amt), go: 'requests' });
    return '';
  },
  payStaffAsk(id, amt) {
    const a = this.sa().find(x => x.id === id); if (!a || a.st !== 'fin' || a.type !== 'advance') return 'Not waiting for payment';
    if (this.me().k !== this.ROLES.finance.k) return 'Only Finance pays this';
    const n = Math.round(+amt || 0); if (n <= 0) return 'Enter the amount paid';
    const m = this.addEntry({ dir: 'out', amt: n, cat: 'Salary advance', party: this.av(a.who).n, ref: 'Salary advance ' + a.id, method: 'Bank' });
    if (m) return m;
    this.patchAsk(id, { st: 'paid', paidAmt: n, log: [...a.log, { by: this.me().k, at: dayKey(0), t: 'Paid ' + this.fmtT(n) }] });
    this.notify({ to: a.who, ic: 'wallet', t: 'Salary advance paid', s: this.fmtT(n), go: 'requests' });
    return '';
  }
};

export function staffAskVals(s) {
  const me = this.me().k, gm = me === this.ROLES.gm.k, fin = me === this.ROLES.finance.k;
  const row = a => ({ id: a.id, what: LBL[a.type], who: this.av(a.who).n, amt: a.type === 'advance' || a.amt ? this.fmtT(a.paidAmt || a.amt) : '', when: a.type === 'advance' ? '' : a.from + (a.to !== a.from ? ' to ' + a.to : ''), reason: a.reason, status: STL[a.st], tone: TONE[a.st], st: a.st,
    approve: () => { const m = this.decideStaffAsk(a.id, true); if (m) this.toast(m); }, decline: () => { const m = this.decideStaffAsk(a.id, false); if (m) this.toast(m); },
    pay: n => { const m = this.payStaffAsk(a.id, n); if (m) this.toast(m); return m; }, payAmt: a.amt,
    att: a.att ? { name: a.att.name, size: this.fmtSize(a.att.size || 0), open: () => this.openDoc({ n: a.att.name, url: a.att.url, path: a.att.path, mime: a.att.mime }) } : null });
  const all = this.sa();
  return { SA: { types: ASK_TYPES, send: f => this.submitStaffAsk(f), store: f => this.storeFile(f), fileProblem: askFileProblem, mine: all.filter(a => a.who === me).map(row), todo: all.filter(a => (gm && a.st === 'gm') || (fin && a.st === 'fin')).map(row), gm, fin } };
}
