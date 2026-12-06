// Downloads: branded PDF lists (jsPDF) and, kept for other uses, Excel files (SheetJS); loaded only when asked for.
import { fileName, dayLabel, tzTime } from './model';

// Saves rows as an .xlsx with sensible column widths and a frozen header row.
export async function saveXlsx(all, name, sheet = 'Guests') {
  const XLSX = await import('xlsx');
  // Columns nobody filled in (e.g. Category when the list has none) are left out of the file.
  const keep = Object.keys(all[0] || {}).filter(c => all.some(r => String(r[c] || '') !== ''));
  const rows = all.map(r => Object.fromEntries(keep.map(c => [c, r[c]])));
  const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ Note: 'No guests in this list yet' }]);
  const cols = Object.keys(rows[0] || { Note: '' });
  ws['!cols'] = cols.map(c => ({ wch: Math.min(48, Math.max(c.length, ...rows.slice(0, 400).map(r => String(r[c] || '').length)) + 2) }));
  ws['!freeze'] = { xSplit: 0, ySplit: 1 };
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheet.slice(0, 31));
  XLSX.writeFile(wb, name);
}

// Plain Latin-1 text only (the built-in PDF fonts cannot draw "·", curly dashes or emoji).
const clean = v => String(v == null ? '' : v).replace(/[−–—]/g, '-').replace(/·/g, '-').replace(/[^\x20-\xFF]/g, '');

// The check-in list of one pass on one day as an A4 PDF: who came in (with the time) and who has not yet.
export async function checkinPdf(event, rows, kind, day, label) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const W = 210, M = 14, GREEN = [20, 132, 60], DEEP = [11, 79, 36], WOOD = [122, 78, 45], MUTED = [92, 107, 96];
  const inn = rows.filter(r => r['Checked in'] === 'Yes').length;
  doc.setFillColor(...DEEP); doc.rect(0, 0, W, 26, 'F');
  doc.setFillColor(...WOOD); doc.rect(0, 26, W, 1.6, 'F');
  doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(15);
  doc.text(clean((event.client || 'CRDB Bank') + ' - ' + (event.title || '')), M, 11);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
  doc.text(clean('Check-in list - ' + label + ' - ' + dayLabel(day, true)), M, 18);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(20); doc.text(inn + ' / ' + rows.length, W - M, 14, { align: 'right' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.text('checked in', W - M, 19.5, { align: 'right' });
  autoTable(doc, {
    startY: 33, margin: { left: M, right: M },
    head: [['#', 'Name', 'Title', 'Branch', 'Phone', 'In', 'Time']],
    body: rows.map((r, i) => [i + 1, r.Name, r.Title, r.Branch, r.Phone, r['Checked in'], r['Check-in time']].map(clean)),
    styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 1.8, textColor: [19, 38, 26] },
    headStyles: { fillColor: GREEN, textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [247, 243, 232] },
    columnStyles: { 0: { cellWidth: 9, halign: 'right' }, 5: { cellWidth: 11, halign: 'center' }, 6: { cellWidth: 14 } },
    didParseCell: d => { if (d.section === 'body' && d.column.index === 5 && d.cell.raw === 'Yes') { d.cell.styles.textColor = GREEN; d.cell.styles.fontStyle = 'bold'; } },
    didDrawPage: () => {
      doc.setFontSize(7.5); doc.setTextColor(...MUTED);
      doc.text(clean('Printed ' + dayLabel(new Date(Date.now() + 3 * 36e5).toISOString().slice(0, 10), true) + ' ' + tzTime(new Date().toISOString()) + ' (Tanzania time) - Event experience by Trinity Mark Solutions'), M, 290);
      doc.text('Page ' + doc.getNumberOfPages(), W - M, 290, { align: 'right' });
    }
  });
  doc.save(fileName(event, 'checkin', 'pdf', kind, day));
}

// Any guest list as a branded landscape A4 PDF: CRDB green header with the event, a summary line, a striped
// table (empty columns left out), and a footer with the print time and page numbers.
export async function listPdf(event, all, what, title, summary = '') {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape', compress: true });
  const W = 297, H = 210, M = 12, GREEN = [20, 132, 60], DEEP = [11, 79, 36], WOOD = [122, 78, 45], MUTED = [92, 107, 96];
  const keep = Object.keys(all[0] || {}).filter(c => all.some(r => String(r[c] || '') !== ''));
  doc.setFillColor(...DEEP); doc.rect(0, 0, W, 30, 'F');
  doc.setFillColor(...WOOD); doc.rect(0, 30, W, 1.6, 'F');
  doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(9);
  doc.text('CRDB NI MIMI', M, 9);
  doc.setFontSize(16); doc.text(clean((event.client || 'CRDB Bank') + ' - ' + (event.title || '')), M, 17);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
  doc.text(clean([event.dates, event.venue].filter(Boolean).join(' - ')), M, 24);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text(clean(title), W - M, 15, { align: 'right' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.text(clean(summary || (all.length + (all.length === 1 ? ' guest' : ' guests'))), W - M, 22, { align: 'right' });
  autoTable(doc, {
    startY: 37, margin: { left: M, right: M, bottom: 14 },
    head: [['#', ...keep]],
    body: all.length ? all.map((r, i) => [i + 1, ...keep.map(c => clean(r[c]))]) : [['', 'No guests in this list yet']],
    styles: { font: 'helvetica', fontSize: keep.length > 10 ? 7 : 8.5, cellPadding: 1.6, textColor: [19, 38, 26], overflow: 'linebreak', lineColor: [226, 220, 204], lineWidth: 0.1 },
    headStyles: { fillColor: GREEN, textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [247, 243, 232] },
    columnStyles: { 0: { cellWidth: 8, halign: 'right', textColor: MUTED } },
    didParseCell: d => {
      if (d.section !== 'body') return;
      const v = d.cell.raw;
      if (v === 'Confirmed' || v === 'Yes') { d.cell.styles.textColor = GREEN; d.cell.styles.fontStyle = 'bold'; }
      if (v === 'Declined') d.cell.styles.textColor = [176, 42, 42];
    },
    didDrawPage: () => {
      doc.setFillColor(...DEEP); doc.rect(0, H - 9, W, 9, 'F');
      doc.setFontSize(7.5); doc.setTextColor(255, 255, 255);
      doc.text(clean('Printed ' + dayLabel(new Date(Date.now() + 3 * 36e5).toISOString().slice(0, 10), true) + ' ' + tzTime(new Date().toISOString()) + ' (Tanzania time) - Event experience by Trinity Mark Solutions - Technology partner Bermi Techs'), M, H - 3.5);
      doc.text('Page ' + doc.getNumberOfPages(), W - M, H - 3.5, { align: 'right' });
    }
  });
  doc.save(fileName(event, what, 'pdf'));
}
