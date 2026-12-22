// Job cards: after a project or an invoice, the job card lists the work delivered (S/N, date, description,
// quantity, status, remarks), is stamped by the company, printed and signed by the client, then sent for payment.
// Steps: Draft → Stamped (with the client) → Signed by the client → Sent for payment → Paid ✅ (when its invoice is paid).
// Made from a project or an invoice and filled in from it (the invoice's lines, or the project's budget lines).
// Management, the GM and Finance stamp it; they, the PA, Operations and the project's PM make and move it.
// Mixed into TrinityApp, so `this` is the app. Stored in the synced `jobCards` collection.
import { dayKey } from './seed';
import { COMPANY, DOC_CSS, FIT_JS, invNo, isCancelled } from './finance';
import { eventFields } from './flow';
import { htmlToPdfBlob, saveBlob } from '../lib/htmlPdf';

export const JC_ST = { draft: 'Draft', issued: 'Stamped · with the client', signed: 'Signed by the client', payment: 'Sent for payment', paid: 'Paid ✅' };
export const JC_STEPS = [['draft', 'Draft'], ['issued', 'Stamped'], ['signed', 'Client signed'], ['payment', 'Sent for payment'], ['paid', 'Paid']];
export const JC_LINE_ST = ['Done', 'Ongoing', 'Not done'];
// The printed card keeps at least this many rows, so the client can add work by hand (as on the paper card).
export const JC_ROWS = 14;
export const JC_FILE_MAX = 10 * 1048576;
export const jcFileProblem = f => !f ? '' : !/\.(pdf|png|jpe?g|webp|heic)$/i.test(f.name || '') ? 'Attach the signed card as a PDF or a photo' : (f.size || 0) > JC_FILE_MAX ? 'The file is too big (10 MB at most)' : '';
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// 2026-12-01 → 01 Dec 2026 (anything else is shown as written).
export const jcDay = d => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || '')); return m ? m[3] + ' ' + MON[+m[2] - 1] + ' ' + m[1] : String(d || ''); };
const qtyOf = v => { const n = +String(v == null ? '' : v).replace(/[^\d.]/g, ''); return isFinite(n) && n > 0 ? n : ''; };
const cleanLine = l => ({ date: String(l.date || '').trim(), desc: String(l.desc || '').trim(), qty: qtyOf(l.qty), st: JC_LINE_ST.includes(l.st) ? l.st : 'Done', rem: String(l.rem || '').trim() });
const daysText = n => (n > 0 ? n + (n === 1 ? ' day' : ' days') : '');

export const jobCardMethods = {
  jcs() { return this.state.jobCards || []; },
  jc(id) { return this.jcs().find(x => x.id === id); },
  // The step shown: a card sent for payment counts as paid once its invoice is paid.
  jcStep(j) { const i = j && j.inv ? (this.state.invoices || []).find(x => x.id === j.inv) : null; return j && j.st === 'payment' && i && i.st === 'paid' ? 'paid' : (j && j.st) || 'draft'; },
  // Who works with job cards: those who invoice (Management, the GM, Finance), the PA, Operations and project managers.
  canJcOn(P) {
    const me = this.me().k;
    return this.canInvoice() || this.projTop() || this.myDept() === 'operations' || (!!P && P.pm === me);
  },
  canJobCards() { const me = this.me().k; return this.canJcOn(null) || (this.state.projects || []).some(p => p.pm === me); },
  // The company stamp goes on by Management, the GM or Finance.
  canStampJc() { return this.canInvoice(); },
  // Filled in from an invoice (its lines), or from the project (its latest invoice, else its budget lines).
  jcPrefill(from) {
    const all = this.state.invoices || [];
    let I = from.inv ? all.find(x => x.id === from.inv) : null;
    const P = (this.state.projects || []).find(p => p.id === ((I && I.p) || from.p)) || null;
    if (!I && P) I = all.filter(x => x.p === P.id && !isCancelled(x)).slice().sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')))[0] || null;
    const E = P ? eventFields(P) : {}, day = E.setupDate || (I && I.at) || dayKey(0);
    let lines = [];
    if (I && I.lines && I.lines.length) lines = I.lines.map(l => ({ date: day, desc: l.item, qty: (+l.n || 1) * (+l.events || 1), st: 'Done', rem: '' }));
    else if (P && P.budget && P.budget.lines && P.budget.lines.length) lines = P.budget.lines.map(l => ({ date: day, desc: l.item, qty: +l.qty || 1, st: 'Done', rem: '' }));
    else lines = [{ date: day, desc: (I && I.title) || (P && P.name) || '', qty: 1, st: 'Done', rem: '' }];
    const days = I && I.lines && I.lines.length ? Math.max(...I.lines.map(l => +l.days || 1)) : 0;
    return { p: P ? P.id : '', inv: I ? I.id : '', c: (I && I.c) || (P && P.client) || '', pn: (I && I.title) || (P && P.name) || '', dur: daysText(days), date: dayKey(0), lines: lines.map(cleanLine).filter(l => l.desc) };
  },
  // Makes a draft job card (or opens the one already made for that invoice) and returns its id, or a message.
  newJobCard(from) {
    from = from || {};
    if (from.inv) { const had = this.jcs().find(j => j.inv === from.inv); if (had) return { id: had.id, had: true }; }
    const f = this.jcPrefill(from), P = f.p ? this.proj(f.p) : null;
    if (!f.p && !f.c) return 'Choose the project or the invoice';
    if (!this.canJcOn(P && P.id ? P : null)) return 'Job cards are made by Management, the GM, Finance, Operations and the project manager';
    const id = this.nextId('JC', this.jcs()), me = this.me().k;
    const j = Object.assign({ id, no: id, st: 'draft', by: me, at: dayKey(0), stamp: null, signed: null, sentPay: null, log: [{ by: me, at: dayKey(0), t: 'Made' + (f.inv ? ' from invoice ' + invNo(this.invoiceById(f.inv)) : '') }] }, f);
    if (!j.lines.length) j.lines = [cleanLine({ date: dayKey(0), desc: '', qty: 1 })];
    this.setState(x => ({ jobCards: [j, ...(x.jobCards || [])] }));
    this.log('clipboard', 'blue', 'Job card made · ' + (j.c || ''), id);
    return { id };
  },
  invoiceById(id) { return (this.state.invoices || []).find(x => x.id === id) || null; },
  // From a button on an invoice or a project: makes (or opens) the card and goes to it.
  startJobCard(from) {
    const r = this.newJobCard(from);
    if (typeof r === 'string') { this.toast(r); return r; }
    this.go('jobcards', { jcSel: r.id, jcFilter: 'all' });
    this.toast(r.had ? 'Job card ' + r.id + ' opened' : 'Job card ' + r.id + ' made · check the lines, then stamp it');
    return '';
  },
  patchJc(id, p, t) {
    const me = this.me().k;
    this.setState(x => ({ jobCards: (x.jobCards || []).map(j => (j.id === id ? Object.assign({}, j, p, t ? { log: [...(j.log || []), { by: me, at: dayKey(0), t }] } : {}) : j)) }));
  },
  canEditJc(j) { return !!j && ['draft', 'issued'].includes(j.st) && this.canJcOn(j.p ? this.proj(j.p) : null); },
  // Editing a stamped card takes the stamp off: it has to be stamped (and printed) again.
  saveJobCard(id, f) {
    const j = this.jc(id); if (!j) return 'Job card not found';
    if (!this.canEditJc(j)) return j.st === 'draft' || j.st === 'issued' ? 'You cannot change this job card' : 'The client has signed this job card · it cannot be changed';
    const lines = (f.lines || []).map(cleanLine).filter(l => l.desc);
    if (!lines.length) return 'Add at least one line of work done';
    const c = String(f.c == null ? j.c : f.c).trim(); if (!c) return 'Write the customer name';
    const p = { c, pn: String(f.pn == null ? j.pn : f.pn).trim(), dur: String(f.dur == null ? j.dur : f.dur).trim(), date: f.date || j.date, lines };
    if (f.inv != null && f.inv !== j.inv) { const I = this.invoiceById(f.inv); if (f.inv && !I) return 'Invoice not found'; p.inv = f.inv; }
    const was = j.st === 'issued';
    if (was) Object.assign(p, { st: 'draft', stamp: null });
    this.patchJc(id, p, was ? 'Changed · stamp taken off' : 'Changed');
    this.toast(was ? j.no + ' saved · stamp it again before printing' : j.no + ' saved');
    return '';
  },
  deleteJobCard(id) {
    const j = this.jc(id); if (!j) return 'Job card not found';
    if (j.st !== 'draft') return 'Only a draft can be deleted';
    if (!this.canEditJc(j)) return 'You cannot delete this job card';
    if (!this.confirm('Delete draft job card ' + j.no + '?')) return 'Not deleted';
    this.setState(x => ({ jobCards: (x.jobCards || []).filter(y => y.id !== id), jcSel: null }));
    this.toast(j.no + ' deleted');
    return '';
  },
  // Stamp & issue: the company stamp appears on the card, ready to print for the client to sign.
  stampJobCard(id) {
    const j = this.jc(id); if (!j) return 'Job card not found';
    if (j.st !== 'draft') return 'This job card is already stamped';
    if (!this.canStampJc()) return 'Management, the GM or Finance stamps job cards';
    if (!(j.lines || []).some(l => l.desc)) return 'Add at least one line of work done';
    const me = this.me();
    this.patchJc(id, { st: 'issued', stamp: { by: me.k, at: dayKey(0) } }, 'Stamped');
    if (j.by && j.by !== me.k) this.notify({ to: j.by, ic: 'clipboard', t: 'Job card stamped · ' + j.no, s: j.c + ' · print it for the client to sign', go: 'jobcards' });
    this.toast(j.no + ' stamped · print it for the client to sign');
    return '';
  },
  async attachJcFile(file) {
    const bad = jcFileProblem({ name: file.name, size: file.size }); if (bad) return bad;
    let info; try { info = await this.storeFile(file); } catch (e) { return 'Upload failed · ' + (e.message || e); }
    return { name: info.name, size: info.size || 0, mime: info.mime || '', url: info.url, path: info.path, at: dayKey(0), by: this.me().k };
  },
  // The client signed the printed card: who signed, when, and (best) a photo or scan of the signed card.
  clientSignedJc(id, f) {
    const j = this.jc(id); if (!j) return 'Job card not found';
    if (j.st !== 'issued') return j.st === 'draft' ? 'Stamp the job card and give it to the client first' : 'This job card is already signed';
    if (!this.canJcOn(j.p ? this.proj(j.p) : null)) return 'You cannot change this job card';
    const name = String((f || {}).name || '').trim(); if (!name) return 'Write the name of the person who signed for the client';
    const at = (f && f.at) || dayKey(0);
    this.patchJc(id, { st: 'signed', signed: { name, at, by: this.me().k, file: (f && f.file) || null } }, 'Signed by ' + name);
    this.toast(j.no + ' signed by ' + name + ' · send it for payment');
    return '';
  },
  // Send for payment: Finance is told; the invoice shows the signed job card.
  sendJcForPayment(id) {
    const j = this.jc(id); if (!j) return 'Job card not found';
    if (j.st !== 'signed') return j.st === 'payment' ? 'Already sent for payment' : 'The client signs the job card first';
    if (!this.canJcOn(j.p ? this.proj(j.p) : null)) return 'You cannot change this job card';
    const me = this.me(), I = j.inv ? this.invoiceById(j.inv) : null;
    this.patchJc(id, { st: 'payment', sentPay: { by: me.k, at: dayKey(0) } }, 'Sent for payment');
    if (I) this.setState(x => ({ invoices: (x.invoices || []).map(i => (i.id === I.id ? Object.assign({}, i, { jc: id }) : i)) }));
    const fin = this.roleKey('finance', 'RT');
    const what = j.c + (I ? ' · invoice ' + invNo(I) : ' · no invoice yet');
    [...new Set([fin, ...(I && I.by ? [I.by] : [])])].filter(k => k && k !== me.k).forEach(to => this.notify({ to, ic: 'wallet', t: 'Job card signed · ready for payment · ' + j.no, s: what + ' · from ' + me.n, go: 'jobcards' }));
    this.log('wallet', 'green', 'Job card sent for payment · ' + j.c, j.no + (I ? ' · ' + invNo(I) : ''));
    this.toast(j.no + ' sent for payment' + (I ? ' with ' + invNo(I) : ' · Finance is told to make the invoice'));
    return '';
  },
  // One step back (a mistake): Sent for payment → Signed → Stamped. Management, the GM and Finance.
  backJobCard(id) {
    const j = this.jc(id); if (!j) return 'Job card not found';
    if (!this.canStampJc()) return 'Management, the GM or Finance moves a job card back';
    const prev = { payment: 'signed', signed: 'issued', issued: 'draft' }[j.st]; if (!prev) return '';
    const p = { st: prev };
    if (j.st === 'payment') p.sentPay = null;
    if (j.st === 'signed') p.signed = null;
    if (j.st === 'issued') p.stamp = null;
    this.patchJc(id, p, 'Back to ' + JC_ST[prev]);
    if (j.st === 'payment' && j.inv) this.setState(x => ({ invoices: (x.invoices || []).map(i => (i.id === j.inv && i.jc === id ? Object.assign({}, i, { jc: null }) : i)) }));
    return '';
  },

  // The printable job card: the paper card's content in the invoice's look; stamp once stamped.
  jobCardHtml(id) {
    const j = this.jc(id); if (!j) return '';
    const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const origin = typeof location !== 'undefined' ? location.origin : '';
    const P = j.p ? this.proj(j.p) : {}, I = j.inv ? this.invoiceById(j.inv) : null, PO = P && P.id ? (this.posOf(P)[0] || null) : null;
    const lines = j.lines || [];
    const rows = lines.map((l, k) => `<tr><td>${String(k + 1).padStart(2, '0')}</td><td>${esc(jcDay(l.date))}</td><td>${esc(l.desc)}</td><td class=r>${esc(l.qty)}</td><td>${esc(l.st)}</td><td>${esc(l.rem)}</td></tr>`).join('') +
      Array.from({ length: Math.max(0, JC_ROWS - lines.length) }, () => '<tr class=blank><td></td><td></td><td></td><td></td><td></td><td></td></tr>').join('');
    const S = j.stamp, G = j.signed, stamped = !!S;
    const kv = (k, v) => (v ? `<span>${k}</span><b>${esc(v)}</b>` : '');
    return `<!doctype html><html><head><meta charset=utf-8><title>${esc(j.no)} · ${esc(j.c)}</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap" rel=stylesheet>
<style>
${DOC_CSS}
.jc{text-align:right}.jc h1{margin:0;font-size:30px;letter-spacing:.18em;color:#2B1459}.jc b{color:#8A7239}
.kv{gap:4px 14px}.kv b{font-size:13.5px}
table{margin-top:16px}td{border:1px solid #E4DFEE;border-top:none;font-size:12.5px;vertical-align:top}td:first-child{width:44px;color:#6E6A7C}
tr.blank td{height:30px}th{white-space:nowrap}
.note{margin:14px 0 0;font-size:12px;color:#3D3950}
.sign{display:grid;grid-template-columns:1fr 1fr;gap:28px;margin-top:22px;align-items:end}
.sig{border-top:1px solid #CFC8DD;padding-top:6px;font-size:11.5px;color:#6E6A7C;min-height:120px;position:relative;display:flex;flex-direction:column;justify-content:flex-end;gap:2px}
.sig b{color:#17152A;font-size:12.5px}.line{display:flex;gap:8px;align-items:flex-end}.line i{flex:1;border-bottom:1px dotted #9A93AC;height:18px;font-style:normal;color:#17152A;font-weight:600;font-size:12.5px}
.stamp{position:absolute;left:6px;bottom:44px;width:150px;opacity:.9;transform:rotate(-6deg)}
.draft{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;font-size:88px;font-weight:800;color:rgba(178,58,70,.09);transform:rotate(-24deg);letter-spacing:.1em}
</style></head><body><div class=bar><button onclick="print()">Print / Save PDF</button></div><div class=page>
${stamped ? '' : '<div class=draft>DRAFT</div>'}<div class=fit>
<div class=top><img src="${origin}/brand/trinity-logo-full.png" alt="Trinity Mark"><div class=jc><h1>JOB CARD</h1><div><b>${esc(j.no)}</b></div><div>Date: ${esc(jcDay(j.date))}</div></div></div>
<div class=band></div>
<div class=grid><div class=box><div class=lbl>Project</div><div class=kv>${kv('Project name', j.pn)}${kv('Customer name', j.c)}${kv('Project duration', j.dur)}</div></div>
<div class=box><div class=lbl>Reference</div><div class=kv><span>Date</span><b>${esc(jcDay(j.date))}</b>${kv('Invoice no', I ? invNo(I) : '')}${kv('PO number', PO ? PO.no : '')}</div></div></div>
<table><thead><tr><th>S/N</th><th>Date</th><th>Description</th><th class=r>Quantity</th><th>Status</th><th>Remarks</th></tr></thead><tbody>${rows}</tbody></table>
<p class=note>We confirm that the work listed above was delivered as agreed.</p>
<div class=sign>
<div class=sig>${stamped ? `<img class=stamp src="${origin}/brand/company-stamp.png" alt="">` : '<i style="color:#B23A46;font-style:normal;margin-bottom:auto">Not stamped yet</i>'}<span>For</span><b>${COMPANY.name}</b><span>${stamped ? 'Stamped ' + esc(jcDay(S.at)) + ' · ' + esc(this.av(S.by).n) : ''}</span></div>
<div class=sig><span style="margin-bottom:auto">Client acceptance</span><div class=line><span>Name</span><i>${G ? esc(G.name) : ''}</i></div><div class=line><span>Signature</span><i></i></div><div class=line><span>Date</span><i>${G ? esc(jcDay(G.at)) : ''}</i></div></div>
</div>
</div>
<div class=foot><span>${COMPANY.box}</span><span>${COMPANY.line}</span></div>
</div>
<script>${FIT_JS}</script></body></html>`;
  },
  printJobCard(id) {
    const html = this.jobCardHtml(id); if (!html) return;
    const w = window.open('', '_blank'); if (!w) { this.toast('Allow pop-ups to open the job card'); return; }
    w.document.open(); w.document.write(html); w.document.close();
  },
  jobCardFileName(id) {
    const j = this.jc(id); if (!j) return 'Job card.pdf';
    return ('Job card ' + j.no + ' ' + (j.c || '')).replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim() + '.pdf';
  },
  async downloadJobCard(id, share) {
    const name = this.jobCardFileName(id);
    try {
      const blob = await htmlToPdfBlob(this.jobCardHtml(id));
      if (share && navigator.share) {
        const file = new File([blob], name, { type: 'application/pdf' });
        try { await navigator.share({ files: [file], title: name.replace(/\.pdf$/, '') }); return ''; } catch (e) { if (e && e.name === 'AbortError') return ''; }
      }
      saveBlob(blob, name);
      this.toast('Downloaded · ' + name);
      return '';
    } catch (e) {
      console.error(e);
      this.printJobCard(id);
      return 'Could not make the PDF file here · opened the job card to save instead';
    }
  },
  // For an invoice row: its job card (or the button to make one).
  jcForInvoice(i) {
    if (!i || isCancelled(i) || !this.canJobCards()) return null;
    const j = this.jcs().find(x => x.inv === i.id) || (i.jc ? this.jc(i.jc) : null);
    if (j) return { has: true, no: j.no, step: JC_ST[this.jcStep(j)], open: () => this.go('jobcards', { jcSel: j.id, jcFilter: 'all' }) };
    return { has: false, make: () => this.startJobCard({ inv: i.id }) };
  }
};

export function jobCardVals(s) {
  if (!this.canJobCards()) return { JC: null };
  const me = this.me().k, all = s.jobCards || [], wide = this.canJcOn(null);
  // Project managers see the cards of their own projects; the rest see them all.
  const mine = wide ? all : all.filter(j => j.p && this.proj(j.p).pm === me);
  const t = r => () => { const m = r(); if (m && m !== 'Not deleted') this.toast(m); return m; };
  const invs = (s.invoices || []).filter(i => !isCancelled(i));
  const invOpt = i => ({ v: i.id, l: invNo(i) + ' · ' + i.c, s: this.proj(i.p).name || '' });
  const row = j => {
    const step = this.jcStep(j), P = j.p ? this.proj(j.p) : null, I = j.inv ? this.invoiceById(j.inv) : null, can = this.canJcOn(P && P.id ? P : null);
    return { id: j.id, no: j.no, c: j.c, pn: j.pn, dur: j.dur || '', date: j.date, dateT: jcDay(j.date), st: step, step: JC_ST[step], lines: j.lines || [],
      stepN: JC_STEPS.findIndex(x => x[0] === step),
      inv: I ? { no: invNo(I), st: I.st, open: () => this.finGo('invoices', { invSel: I.id }) } : null, invId: j.inv || '',
      invOpts: invs.filter(i => !j.p || i.p === j.p).map(invOpt),
      by: this.av(j.by).n, stamp: j.stamp ? jcDay(j.stamp.at) + ' · ' + this.av(j.stamp.by).n : '',
      signed: j.signed ? { name: j.signed.name, at: jcDay(j.signed.at), file: j.signed.file ? { name: j.signed.file.name, open: () => this.openDoc({ n: j.signed.file.name, url: j.signed.file.url, path: j.signed.file.path, mime: j.signed.file.mime }) } : null } : null,
      sentPay: j.sentPay ? jcDay(j.sentPay.at) + ' · ' + this.av(j.sentPay.by).n : '',
      canEdit: this.canEditJc(j), save: f => this.saveJobCard(j.id, f),
      del: j.st === 'draft' && this.canEditJc(j) ? t(() => this.deleteJobCard(j.id)) : null,
      doStamp: j.st === 'draft' && this.canStampJc() ? t(() => this.stampJobCard(j.id)) : null,
      needsStamp: j.st === 'draft' && !this.canStampJc(),
      sign: j.st === 'issued' && can ? f => this.clientSignedJc(j.id, f) : null,
      upload: file => this.attachJcFile(file), fileProblem: jcFileProblem,
      send: j.st === 'signed' && can ? t(() => this.sendJcForPayment(j.id)) : null,
      makeInvoice: step === 'payment' && !I && this.canInvoice() ? () => this.openModal('invoice', { p: j.p }) : null,
      back: this.canStampJc() && ['issued', 'signed', 'payment'].includes(j.st) ? t(() => this.backJobCard(j.id)) : null,
      print: () => this.printJobCard(j.id), download: () => this.downloadJobCard(j.id), share: () => this.downloadJobCard(j.id, true),
      sel: s.jcSel === j.id, open: () => this.setState({ jcSel: s.jcSel === j.id ? null : j.id }),
      log: (j.log || []).slice(-6).reverse().map(x => ({ t: x.t, at: jcDay(x.at), by: this.av(x.by).n })) };
  };
  const list = mine.map(row);
  const filter = s.jcFilter || 'open';
  const projects = (s.projects || []).filter(p => this.canJcOn(p)).map(p => ({ v: p.id, l: p.client + ' · ' + p.name, s: p.id }));
  return { JC: {
    filter, setFilter: k => this.setState({ jcFilter: k, jcSel: null }),
    nums: { draft: list.filter(j => j.st === 'draft').length, issued: list.filter(j => j.st === 'issued').length, signed: list.filter(j => j.st === 'signed').length, payment: list.filter(j => j.st === 'payment').length },
    list: list.filter(j => (filter === 'open' ? j.st !== 'paid' && j.st !== 'payment' : filter === 'payment' ? j.st === 'payment' : filter === 'paid' ? j.st === 'paid' : true)),
    projects, invoices: invs.map(invOpt), lineSt: JC_LINE_ST, today: dayKey(0),
    make: from => { const r = this.newJobCard(from); if (typeof r === 'string') return r; this.setState({ jcSel: r.id, jcFilter: 'all' }); this.toast(r.had ? 'Job card ' + r.id + ' opened' : 'Job card ' + r.id + ' made · check the lines, then stamp it'); return ''; },
    canStamp: this.canStampJc()
  } };
}
