import { formatInr, toNumber } from './format';
import type { CommissionStatementData } from './types';
import { COMMISSION_STATUS_LABEL } from './constants';

export type CellKind = 'text' | 'currency' | 'number' | 'date' | 'percent';
export interface ExportColumn<T> {
  header: string;
  value: (row: T) => string | number | null | undefined;
  kind?: CellKind;
}
export interface ExportSheet<T = unknown> { name: string; columns: ExportColumn<T>[]; rows: T[] }

/** Spreadsheet apps execute cells starting with these characters as formulas. Text cells get a leading apostrophe. */
function guardText(s: string): string {
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
}

function csvCell(v: string | number | null | undefined, kind: CellKind = 'text'): string {
  if (v === null || v === undefined) return '';
  const s = typeof v === 'number' ? String(v) : kind === 'text' || kind === 'date' ? guardText(v) : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Pure: builds CSV text (CRLF, quoted where needed). */
export function toCsv<T>(columns: ExportColumn<T>[], rows: T[]): string {
  const head = columns.map((c) => csvCell(c.header)).join(',');
  const body = rows.map((r) => columns.map((c) => csvCell(c.value(r), c.kind)).join(','));
  return [head, ...body].join('\r\n');
}

export function toDisplayRows<T>(columns: ExportColumn<T>[], rows: T[], currencySymbol = '₹'): string[][] {
  return rows.map((r) =>
    columns.map((c) => {
      const v = c.value(r);
      if (v === null || v === undefined || v === '') return '';
      if (c.kind === 'currency') return formatInr(v, { symbol: currencySymbol, fractionDigits: 2 });
      if (c.kind === 'percent') return `${toNumber(v)}%`;
      return String(v);
    }),
  );
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportCsv<T>(filename: string, columns: ExportColumn<T>[], rows: T[]): void {
  downloadBlob(new Blob(['﻿', toCsv(columns, rows)], { type: 'text/csv;charset=utf-8' }), filename);
}

export async function exportXlsx(filename: string, sheets: ExportSheet<never>[], meta?: { title?: string }): Promise<void> {
  const { Workbook } = await import('exceljs'); // heavy: loaded only on demand
  const wb = new Workbook();
  wb.creator = 'Shree Digitax Solutions';
  wb.created = new Date();
  for (const sheet of sheets as unknown as ExportSheet<unknown>[]) {
    const ws = wb.addWorksheet(sheet.name.slice(0, 31));
    if (meta?.title) { ws.addRow([meta.title]).font = { bold: true, size: 13 }; ws.addRow([]); }
    const header = ws.addRow(sheet.columns.map((c) => c.header));
    header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F1E36' } };
    for (const r of sheet.rows) {
      ws.addRow(sheet.columns.map((c) => {
        const v = c.value(r);
        if (v === null || v === undefined) return null;
        if (c.kind === 'currency' || c.kind === 'number' || c.kind === 'percent') return toNumber(v);
        return typeof v === 'string' ? guardText(v) : v;
      }));
    }
    sheet.columns.forEach((c, i) => {
      const col = ws.getColumn(i + 1);
      col.width = Math.min(40, Math.max(12, c.header.length + 4));
      if (c.kind === 'currency') col.numFmt = '#,##0.00';
    });
  }
  const buf = await wb.xlsx.writeBuffer();
  downloadBlob(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), filename);
}

export async function exportPdf(
  filename: string,
  opts: { title: string; subtitle?: string; blocks: Array<{ heading: string; columns: ExportColumn<never>[]; rows: never[]; foot?: string[] }> },
): Promise<void> {
  const [{ jsPDF }, autoTableMod] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const autoTable = autoTableMod.default;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  doc.setFont('helvetica', 'bold').setFontSize(16).text(opts.title, 40, 44);
  doc.setFont('helvetica', 'normal').setFontSize(10);
  if (opts.subtitle) doc.text(opts.subtitle, 40, 62);
  let y = 80;
  for (const b of opts.blocks) {
    doc.setFont('helvetica', 'bold').setFontSize(11).text(b.heading, 40, y);
    // Helvetica has no rupee glyph: PDF uses "Rs."
    autoTable(doc, {
      startY: y + 8,
      head: [b.columns.map((c) => c.header)],
      body: toDisplayRows(b.columns as ExportColumn<unknown>[], b.rows as unknown[], 'Rs.'),
      foot: b.foot ? [b.foot] : undefined,
      styles: { fontSize: 8.5, cellPadding: 4 },
      headStyles: { fillColor: [15, 30, 54] },
      footStyles: { fillColor: [246, 238, 219], textColor: [15, 30, 54] },
      columnStyles: Object.fromEntries(b.columns.map((c, i) => [i, { halign: c.kind === 'currency' || c.kind === 'number' || c.kind === 'percent' ? 'right' : 'left' }])),
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 24;
  }
  doc.save(filename);
}

/* ---------------- Commission statement: rows built from EXACTLY what commission_statement() returned ---------------- */
type E = CommissionStatementData['entries'][number];
type P = CommissionStatementData['payouts'][number];

export const statementEntryColumns: ExportColumn<E>[] = [
  { header: 'Date', value: (r) => r.date, kind: 'date' },
  { header: 'Client', value: (r) => r.client },
  { header: 'Service', value: (r) => r.service },
  { header: 'Invoice', value: (r) => r.invoice_no },
  { header: 'Type', value: (r) => r.kind },
  { header: 'Eligible amount', value: (r) => r.eligible_amount, kind: 'currency' },
  { header: 'Share basis', value: (r) => (r.share_type === 'percent' ? (r.pct_snapshot === null ? '' : `${r.pct_snapshot}%`) : r.share_type === 'fixed' ? 'Fixed' : '') },
  { header: 'Partner share', value: (r) => r.partner_share, kind: 'currency' },
  { header: 'Paid', value: (r) => r.paid_amount, kind: 'currency' },
  { header: 'Status', value: (r) => COMMISSION_STATUS_LABEL[r.status] ?? r.status },
];
export const statementPayoutColumns: ExportColumn<P>[] = [
  { header: 'Payout code', value: (r) => r.payout_code },
  { header: 'Paid on', value: (r) => r.paid_on, kind: 'date' },
  { header: 'UTR / reference', value: (r) => r.utr },
  { header: 'Amount paid', value: (r) => r.amount, kind: 'currency' },
  { header: 'Reversals netted', value: (r) => r.offset_amount, kind: 'currency' },
];

export function buildStatementSheets(s: CommissionStatementData) {
  return {
    entries: { name: 'Entries', columns: statementEntryColumns, rows: s.entries },
    payouts: { name: 'Payouts', columns: statementPayoutColumns, rows: s.payouts },
    totals: [
      { label: 'Eligible revenue', value: s.totals.eligible },
      { label: 'Partner share', value: s.totals.partner_share },
      { label: 'Paid', value: s.totals.paid },
    ],
  };
}

export const statementFilename = (s: CommissionStatementData, ext: string) => `commission-statement_${s.from}_to_${s.to}.${ext}`;

export function exportStatementCsv(s: CommissionStatementData): void {
  const b = buildStatementSheets(s);
  exportCsv(statementFilename(s, 'csv'), b.entries.columns, b.entries.rows);
}
export async function exportStatementXlsx(s: CommissionStatementData): Promise<void> {
  const b = buildStatementSheets(s);
  const totals: ExportSheet<{ label: string; value: number }> = {
    name: 'Totals',
    columns: [{ header: 'Measure', value: (r) => r.label }, { header: 'Amount', value: (r) => r.value, kind: 'currency' }],
    rows: b.totals,
  };
  await exportXlsx(statementFilename(s, 'xlsx'), [b.entries, b.payouts, totals] as unknown as ExportSheet<never>[], {
    title: `Commission statement ${s.from} to ${s.to}`,
  });
}
export async function exportStatementPdf(s: CommissionStatementData, partnerName: string): Promise<void> {
  const b = buildStatementSheets(s);
  const t = b.totals.map((x) => `${x.label}: ${formatInr(x.value, { symbol: 'Rs.', fractionDigits: 2 })}`).join('   ');
  await exportPdf(statementFilename(s, 'pdf'), {
    title: 'Shree Digitax Solutions - Commission Statement',
    subtitle: `${partnerName}   |   ${s.from} to ${s.to}   |   ${t}`,
    blocks: [
      { heading: 'Commission entries', columns: b.entries.columns as never, rows: b.entries.rows as never },
      { heading: 'Payouts', columns: b.payouts.columns as never, rows: b.payouts.rows as never },
    ],
  });
}
