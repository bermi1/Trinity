// The daily float report as a clean, branded A4 PDF (what Finance sends to Management and the GM).
// Built with jsPDF (loaded only when the report is made): summary tiles, then one table per section that
// has something in it, a sign-off block and a footer with page numbers on every page.
import { COMPANY } from './finance';

const PURPLE = [43, 20, 89], GOLD = [138, 114, 57], INK = [23, 21, 42], MUTED = [110, 106, 124], LINE = [222, 217, 232], TINT = [246, 243, 251];
const RED = [178, 58, 70];
// Plain Latin-1 text only (the built-in PDF fonts cannot draw the special minus, ticks or emoji).
const clean = v => String(v == null ? '' : v).replace(/[−–—]/g, '-').replace(/[·•]/g, '·').replace(/[^\x20-\xFF]/g, '');
const n0 = v => Math.round(+v || 0).toLocaleString('en-US');
const sg = v => (v < 0 ? '-' : '') + n0(Math.abs(v));

async function logoData() {
  try {
    const r = await fetch('/brand/trinity-logo-full.png'); if (!r.ok) return null;
    const b = await r.blob();
    const url = await new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(b); });
    const size = await new Promise(ok => { const i = new Image(); i.onload = () => ok({ w: i.naturalWidth, h: i.naturalHeight }); i.onerror = () => ok(null); i.src = url; });
    return size ? { url, ...size } : null;
  } catch (e) { return null; }
}

export async function floatReportPdf(R) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210, M = 14, CW = W - 2 * M;
  let y = M;

  // Header: logo, title, reference and day.
  const logo = await logoData();
  if (logo) { const h = 13, w = Math.min(60, (logo.w / logo.h) * h); doc.addImage(logo.url, 'PNG', M, y, w, h); }
  else { doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(...PURPLE); doc.text('TRINITY MARK', M, y + 8); }
  doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor(...PURPLE);
  doc.text('DAILY FLOAT REPORT', W - M, y + 5, { align: 'right' });
  doc.setFontSize(9.5); doc.setTextColor(...GOLD); doc.text(clean(R.ref), W - M, y + 10, { align: 'right' });
  doc.setFont('helvetica', 'normal'); doc.setTextColor(...MUTED); doc.text(clean(R.label), W - M, y + 14.5, { align: 'right' });
  y += 19;
  doc.setFillColor(...PURPLE); doc.rect(M, y, CW, 1.2, 'F'); doc.setFillColor(...GOLD); doc.rect(M, y + 1.2, CW, 0.5, 'F');
  y += 6;

  const note = (text, color, fill) => {
    doc.setFillColor(...fill); doc.setDrawColor(...color); doc.setLineWidth(0.3);
    const lines = doc.splitTextToSize(clean(text), CW - 8);
    doc.roundedRect(M, y, CW, 5 + lines.length * 4.2, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(...color); doc.text(lines, M + 4, y + 5.2);
    y += 8 + lines.length * 4.2;
  };
  if (R.revised) note('Revised: the closing balance was TZS ' + sg(R.revised.was) + ' when sent, it is now TZS ' + sg(R.revised.now) + '.', [138, 100, 20], [251, 246, 234]);

  // Four summary tiles: opening, in, out, closing.
  const tiles = [['Opening balance', sg(R.open), 'Carried from the day before'], ['Money in', n0(R.in), 'Float ' + n0(R.float) + ' · change ' + n0(R.returnedT)], ['Money out', n0(R.out), R.paid.length + (R.paid.length === 1 ? ' request · ' : ' requests · ') + R.nExp + (R.nExp === 1 ? ' expense' : ' expenses')], ['Closing balance', sg(R.close), 'Carried down']];
  const gap = 3, tw = (CW - gap * 3) / 4, th = 22;
  tiles.forEach(([l, v, s], i) => {
    const x = M + i * (tw + gap), last = i === 3;
    doc.setFillColor(...(last ? PURPLE : TINT)); doc.roundedRect(x, y, tw, th, 2, 2, 'F');
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...(last ? [225, 214, 245] : MUTED)); doc.text(l.toUpperCase(), x + 3.5, y + 5.5);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(...(last ? [255, 255, 255] : (R.close < 0 && last ? RED : INK))); doc.text('TZS ' + v, x + 3.5, y + 13);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(...(last ? [225, 214, 245] : MUTED)); doc.text(doc.splitTextToSize(clean(s), tw - 7)[0], x + 3.5, y + 18.5);
  });
  y += th + 4;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...MUTED);
  doc.text(clean(sg(R.open) + ' + ' + n0(R.in) + ' - ' + n0(R.out) + ' = ' + sg(R.close) + (R.check ? '   (balances)' : '   (does not balance)')), M, y);
  const W8 = R.waiting;
  doc.text(clean('Waiting for payment: ' + W8.n + ' · TZS ' + n0(W8.total) + '     Not yet accounted for: ' + R.advances.length + ' · TZS ' + n0(R.advancesT)), W - M, y, { align: 'right' });
  y += 5;
  if (R.shortBy) note('Approved requests waiting (TZS ' + n0(W8.total) + ') are more than the closing balance: short by TZS ' + n0(R.shortBy) + '.', RED, [251, 237, 238]);

  // One table per section that has rows.
  const section = (title, extra, head, body, foot, right) => {
    if (!body.length) return;
    if (y > 262) { doc.addPage(); y = M; }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(...PURPLE); doc.text(clean(title).toUpperCase(), M, y + 4);
    if (extra) { doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...MUTED); doc.text(clean(extra), W - M, y + 4, { align: 'right' }); }
    const cols = {}; (right || []).forEach(i => { cols[i] = { halign: 'right' }; });
    autoTable(doc, {
      startY: y + 6, margin: { left: M, right: M, bottom: 18 }, theme: 'plain',
      head: [head.map(clean)], body: body.map(r => r.map(clean)), foot: foot ? [foot.map(clean)] : undefined,
      styles: { font: 'helvetica', fontSize: 8.3, cellPadding: { top: 1.8, bottom: 1.8, left: 2, right: 2 }, textColor: INK, lineColor: LINE, lineWidth: { bottom: 0.2 } },
      headStyles: { fillColor: PURPLE, textColor: 255, fontStyle: 'bold', fontSize: 7.8 },
      footStyles: { fillColor: TINT, textColor: PURPLE, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [251, 250, 253] }, columnStyles: cols, showFoot: 'lastPage',
      didParseCell: d => { if (right && right.includes(d.column.index)) d.cell.styles.halign = 'right'; if (d.section !== 'body') return; if (/\(void\)$/.test(String(d.row.raw[d.row.raw.length - 1] || ''))) d.cell.styles.textColor = [169, 163, 184]; },
    });
    y = doc.lastAutoTable.finalY + 7;
  };
  section('Float received', 'TZS ' + n0(R.float), ['Time', 'From', 'Note', 'Method', 'Amount'], R.grants.map(g => [g.time, g.from, g.note, g.method, n0(g.amt)]), null, [4]);
  section('Requests submitted today', R.submitted.length + ' · TZS ' + n0(R.submittedT), ['Request', 'Requested by', 'Project', 'Amount', 'Status'], R.submitted.map(r => [r.id, r.who, r.where, n0(r.amt), r.st]), null, [3]);
  section('Requests paid today', R.paid.length + ' · TZS ' + n0(R.requestsT), ['Time', 'Request', 'Paid to', 'Project', 'Asked', 'Paid', 'Charges', 'Method'], R.paid.map(r => [r.time, r.id, r.who, r.where, n0(r.asked), n0(r.paid), r.fee ? n0(r.fee) : '-', r.method]), null, [4, 5, 6]);
  section('Daily expenses', R.nExp + ' · TZS ' + n0(R.expensesT), ['Time', 'What for', 'Paid to', 'Project', 'Amount', 'Charges', 'Method', 'Voucher'], R.expenses.map(e => [e.time, e.cat + (e.what ? ' · ' + e.what : ''), e.who, e.where, n0(e.amt), e.fee ? n0(e.fee) : '-', e.method, (e.voucher || '') + (e.void ? ' (void)' : '')]), null, [4, 5]);
  section('Change returned', 'TZS ' + n0(R.returnedT), ['Request', 'From', 'Project', 'Paid', 'Spent', 'Returned', 'Method'], R.returned.map(r => [r.id, r.who, r.where, n0(r.paid), n0(r.spent), n0(r.back), r.method]), null, [3, 4, 5]);
  section('Spending by project today', '', ['Project', 'Requests', 'Expenses', 'Total'], [...R.byProject.map(r => [r.name, n0(r.requests), n0(r.expenses), n0(r.total)]), ...(R.charges ? [['Transaction charges', '', '', n0(R.charges)]] : [])], R.byProject.length || R.charges ? ['Total out', '', '', n0(R.out)] : null, [1, 2, 3]);
  section('Waiting for payment', W8.n + ' approved · TZS ' + n0(W8.total), ['Request', 'Who', 'Project', 'Amount', 'Status', 'Days'], W8.list.map(r => [r.id, r.who, r.where, n0(r.amt), r.st, r.days == null ? '' : String(r.days)]), null, [3, 5]);
  section('Paid, not yet accounted for', R.advances.length + ' · TZS ' + n0(R.advancesT), ['Who', 'Request', 'Project', 'Paid on', 'Amount', 'Days', 'Status'], R.advances.map(a => [a.who, a.id, a.where, a.paidOn, n0(a.paid), String(a.days), a.st === 'submitted' ? 'Receipts with Finance' : a.st === 'back' ? 'Sent back' : a.dueText]), R.advances.length ? ['Total', '', '', '', n0(R.advancesT), '', ''] : null, [4, 5]);

  // Sign-off.
  if (y > 255) { doc.addPage(); y = M; }
  y += 8;
  const half = (CW - 16) / 2;
  [['Prepared by (Finance)', R.preparedBy, 'Sent ' + (R.preparedAt || '')], ['Received by Management', '', 'Sign and date']].forEach(([l, n, s], i) => {
    const x = M + i * (half + 16);
    doc.setDrawColor(207, 200, 221); doc.setLineWidth(0.3); doc.line(x, y, x + half, y);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...MUTED); doc.text(clean(l), x, y + 4.5);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(...INK); doc.text(clean(n), x, y + 10);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...MUTED); doc.text(clean(s), x, y + 15);
  });

  // Footer on every page.
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...LINE); doc.setLineWidth(0.3); doc.line(M, 284, W - M, 284);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...MUTED);
    doc.text(clean(COMPANY.box || 'Trinity Mark Solutions'), M, 289);
    doc.text(clean(R.ref + ' · Trinity Mark 360 · Page ' + p + ' of ' + pages), W - M, 289, { align: 'right' });
  }
  return doc.output('blob');
}
