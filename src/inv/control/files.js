// Spreadsheet files the staff download (Excel and CSV), and reading the files they upload.
import * as XLSX from 'xlsx';
import { saveBlob } from './ui';
import { readSheet } from './logic';

export function sheetBlob(rows, sheet = 'List') {
  const wb = XLSX.utils.book_new(), ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ '': 'Nothing to list' }]);
  // Columns wide enough to read without dragging.
  const keys = Object.keys(rows[0] || {});
  ws['!cols'] = keys.map(k => ({ wch: Math.min(60, Math.max(k.length, ...rows.slice(0, 200).map(r => String(r[k] == null ? '' : r[k]).length)) + 2) }));
  XLSX.utils.book_append_sheet(wb, ws, sheet.slice(0, 31));
  return new Blob([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
export function csvText(rows) { return XLSX.utils.sheet_to_csv(XLSX.utils.json_to_sheet(rows)); }
export const downloadXlsx = (rows, name, sheet) => saveBlob(sheetBlob(rows, sheet), name);
// The byte-order mark makes Excel read names with accents correctly.
export const downloadCsv = (rows, name) => saveBlob(new Blob(['﻿' + csvText(rows)], { type: 'text/csv;charset=utf-8' }), name);

// An uploaded .xlsx/.xls/.csv/.txt file as rows of text.
export async function readUpload(file) {
  const isText = /\.(csv|txt|tsv)$/i.test(file.name) || /^text\//.test(file.type);
  const data = isText ? await file.text() : await file.arrayBuffer();
  return readSheet(data);
}
export const stamp = () => new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '').replace(/^(\d{8})(\d{4})$/, '$1-$2');
