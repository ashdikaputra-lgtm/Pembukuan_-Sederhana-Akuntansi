import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { num } from './accounting';

export interface ExportReportOptions {
  fileName: string;
  title: string;
  subtitle: string;
  companyName?: string;
  rows: (string | number)[][];
}

export interface AccountingStatementLine {
  label: string;
  indent?: 0 | 1 | 2;
  detailCol?: number | null;
  totalCol?: number | null;
  isParensDetail?: boolean;
  isParensTotal?: boolean;
  underlineDetail?: 'single' | 'double';
  underlineTotal?: 'single' | 'double';
  bold?: boolean;
  spacerBefore?: boolean;
}

export interface AccountingStatementOptions {
  fileName: string;
  companyName?: string;
  title: string;
  periodLine: string;
  unitLine?: string;
  lines: AccountingStatementLine[];
}

function formatAccountingAmount(val: number, forceParens?: boolean): string {
  const absFormatted = num(Math.abs(val));
  if (forceParens || val < 0) {
    return `(${absFormatted})`;
  }
  return absFormatted;
}

function formatCell(val: string | number): string {
  if (typeof val === 'number') {
    return val < 0 ? `(${num(Math.abs(val))})` : num(val);
  }
  return String(val);
}

function isGroupRow(row: (string | number)[]): boolean {
  if (row.length < 2) return false;
  const nonEmptyTail = row
    .slice(1)
    .every((c) => c === '' || c === null || c === undefined);
  return typeof row[0] === 'string' && row[0].trim().length > 0 && nonEmptyTail;
}

function isTotalRow(row: (string | number)[]): boolean {
  const first = String(row[0] ?? '').toLowerCase();
  const second = String(row[1] ?? '').toLowerCase();
  return (
    first.startsWith('total') ||
    first.startsWith('jumlah') ||
    first.startsWith('laba') ||
    first.startsWith('rugi') ||
    first.startsWith('saldo akhir') ||
    second.startsWith('total') ||
    second.startsWith('saldo akhir')
  );
}

function detectNumericCols(rows: (string | number)[][]): Set<number> {
  const numericCols = new Set<number>();
  if (rows.length <= 1) return numericCols;
  const colCount = rows[0].length;
  for (let c = 0; c < colCount; c++) {
    let hasNumber = false;
    let onlyNumbersOrEmpty = true;
    for (let r = 1; r < rows.length; r++) {
      const val = rows[r][c];
      if (val === '' || val === null || val === undefined) continue;
      if (typeof val === 'number') {
        hasNumber = true;
      } else {
        onlyNumbersOrEmpty = false;
        break;
      }
    }
    if (hasNumber && onlyNumbersOrEmpty) {
      numericCols.add(c);
    }
  }
  return numericCols;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Ekspor laporan akuntansi formal berbentuk bertahap (Laba Rugi & Neraca) ke PDF
 * mengikuti format kotak resmi akuntansi Indonesia (header tengah, kolom rincian & total,
 * kurung untuk pengurang, serta garis tunggal & ganda).
 */
export function downloadAccountingStatementPdf(
  opts: AccountingStatementOptions
): void {
  const {
    fileName,
    companyName = 'Pembukuan Sederhana',
    title,
    periodLine,
    unitLine = '(dalam rupiah)',
    lines,
  } = opts;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 16;
  const boxWidth = pageWidth - margin * 2;
  const topY = 16;

  // Bagian header terpusat
  const headerTop = topY;
  const headerBottom = topY + 28;

  doc.setDrawColor(40, 40, 40);
  doc.setLineWidth(0.35);

  doc.setFont('times', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(20, 20, 20);
  doc.text(companyName, pageWidth / 2, headerTop + 7, { align: 'center' });

  doc.setFontSize(11.5);
  doc.text(title, pageWidth / 2, headerTop + 13, { align: 'center' });

  doc.setFont('times', 'normal');
  doc.setFontSize(10.5);
  doc.text(periodLine, pageWidth / 2, headerTop + 19, { align: 'center' });
  doc.text(unitLine, pageWidth / 2, headerTop + 24.5, { align: 'center' });

  // Garis pemisah antara header dan isi laporan
  doc.line(margin, headerBottom, margin + boxWidth, headerBottom);

  // Posisi kolom: label di kiri, rincian di tengah-kanan, total di ujung kanan
  const labelBaseX = margin + 6;
  const detailRightX = margin + boxWidth * 0.7;
  const detailLineLeftX = margin + boxWidth * 0.5;
  const totalRightX = margin + boxWidth - 6;
  const totalLineLeftX = margin + boxWidth * 0.76;

  let y = headerBottom + 8;

  lines.forEach((line) => {
    if (line.spacerBefore) {
      y += 3.5;
    }

    const indentOffset =
      line.indent === 2 ? 14 : line.indent === 1 ? 6 : 0;

    doc.setFont('times', line.bold ? 'bold' : 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(20, 20, 20);
    doc.text(line.label, labelBaseX + indentOffset, y);

    if (line.detailCol !== null && line.detailCol !== undefined) {
      const txt = formatAccountingAmount(line.detailCol, line.isParensDetail);
      doc.text(txt, detailRightX, y, { align: 'right' });
    }

    if (line.totalCol !== null && line.totalCol !== undefined) {
      const txt = formatAccountingAmount(line.totalCol, line.isParensTotal);
      doc.text(txt, totalRightX, y, { align: 'right' });
    }

    if (line.underlineDetail) {
      doc.setLineWidth(0.3);
      doc.line(detailLineLeftX, y + 1.4, detailRightX + 1, y + 1.4);
      if (line.underlineDetail === 'double') {
        doc.line(detailLineLeftX, y + 2.5, detailRightX + 1, y + 2.5);
      }
    }

    if (line.underlineTotal) {
      doc.setLineWidth(0.3);
      doc.line(totalLineLeftX, y + 1.4, totalRightX + 1, y + 1.4);
      if (line.underlineTotal === 'double') {
        doc.line(totalLineLeftX, y + 2.5, totalRightX + 1, y + 2.5);
      }
    }

    y += line.underlineDetail === 'double' || line.underlineTotal === 'double' ? 7.5 : 6;
  });

  const boxBottom = Math.max(y + 4, headerBottom + 40);
  doc.setLineWidth(0.35);
  doc.rect(margin, topY, boxWidth, boxBottom - topY);

  doc.setFont('times', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(90, 90, 90);
  doc.text(
    'Sumber: Pembukuan Sederhana',
    pageWidth / 2,
    boxBottom + 6,
    { align: 'center' }
  );

  doc.save(fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`);
}

/**
 * Ekspor laporan akuntansi formal berbentuk bertahap ke Microsoft Word (.docx)
 */
export async function downloadAccountingStatementWord(
  opts: AccountingStatementOptions
): Promise<void> {
  const {
    fileName,
    companyName = 'Pembukuan Sederhana',
    title,
    periodLine,
    unitLine = '(dalam rupiah)',
    lines,
  } = opts;

  const noBorder = { style: BorderStyle.NONE, size: 0, color: 'auto' };
  const outerBorder = { style: BorderStyle.SINGLE, size: 6, color: '222222' };
  const singleRule = { style: BorderStyle.SINGLE, size: 6, color: '222222' };
  const doubleRule = { style: BorderStyle.DOUBLE, size: 6, color: '222222' };

  const headerRow = new TableRow({
    children: [
      new TableCell({
        columnSpan: 3,
        borders: {
          top: outerBorder,
          left: outerBorder,
          right: outerBorder,
          bottom: outerBorder,
        },
        margins: { top: 120, bottom: 120, left: 160, right: 160 },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: companyName,
                bold: true,
                size: 24,
                font: 'Times New Roman',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: title,
                bold: true,
                size: 23,
                font: 'Times New Roman',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: periodLine,
                size: 21,
                font: 'Times New Roman',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: unitLine,
                size: 21,
                font: 'Times New Roman',
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const bodyRows = lines.map((line, index) => {
    const isLast = index === lines.length - 1;
    const indentTwips = line.indent === 2 ? 480 : line.indent === 1 ? 240 : 0;

    const detailTxt =
      line.detailCol !== null && line.detailCol !== undefined
        ? formatAccountingAmount(line.detailCol, line.isParensDetail)
        : '';
    const totalTxt =
      line.totalCol !== null && line.totalCol !== undefined
        ? formatAccountingAmount(line.totalCol, line.isParensTotal)
        : '';

    return new TableRow({
      children: [
        new TableCell({
          width: { size: 54, type: WidthType.PERCENTAGE },
          borders: {
            top: noBorder,
            left: outerBorder,
            right: noBorder,
            bottom: isLast ? outerBorder : noBorder,
          },
          margins: {
            top: line.spacerBefore ? 120 : 40,
            bottom: isLast ? 120 : 40,
            left: 160 + indentTwips,
            right: 80,
          },
          children: [
            new Paragraph({
              children: [
                new TextRun({
                  text: line.label,
                  bold: Boolean(line.bold),
                  size: 21,
                  font: 'Times New Roman',
                }),
              ],
            }),
          ],
        }),
        new TableCell({
          width: { size: 23, type: WidthType.PERCENTAGE },
          borders: {
            top: noBorder,
            left: noBorder,
            right: noBorder,
            bottom:
              line.underlineDetail === 'double'
                ? doubleRule
                : line.underlineDetail === 'single'
                ? singleRule
                : isLast
                ? outerBorder
                : noBorder,
          },
          margins: {
            top: line.spacerBefore ? 120 : 40,
            bottom: isLast ? 120 : 40,
            left: 80,
            right: 100,
          },
          children: [
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              children: [
                new TextRun({
                  text: detailTxt,
                  bold: Boolean(line.bold),
                  size: 21,
                  font: 'Times New Roman',
                }),
              ],
            }),
          ],
        }),
        new TableCell({
          width: { size: 23, type: WidthType.PERCENTAGE },
          borders: {
            top: noBorder,
            left: noBorder,
            right: outerBorder,
            bottom:
              line.underlineTotal === 'double'
                ? doubleRule
                : line.underlineTotal === 'single'
                ? singleRule
                : isLast
                ? outerBorder
                : noBorder,
          },
          margins: {
            top: line.spacerBefore ? 120 : 40,
            bottom: isLast ? 120 : 40,
            left: 80,
            right: 160,
          },
          children: [
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              children: [
                new TextRun({
                  text: totalTxt,
                  bold: Boolean(line.bold),
                  size: 21,
                  font: 'Times New Roman',
                }),
              ],
            }),
          ],
        }),
      ],
    });
  });

  const doc = new Document({
    sections: [
      {
        children: [
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [headerRow, ...bodyRows],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 160 },
            children: [
              new TextRun({
                text: 'Sumber: Pembukuan Sederhana',
                italics: true,
                size: 18,
                font: 'Times New Roman',
                color: '555555',
              }),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(
    blob,
    fileName.endsWith('.docx') ? fileName : `${fileName}.docx`
  );
}

/**
 * Ekspor laporan berbentuk tabel standar (Buku Besar, Neraca Saldo, Rekap Pajak) ke PDF
 * dengan header terpusat formal akuntansi Indonesia.
 */
export function downloadReportPdf(opts: ExportReportOptions): void {
  const { fileName, title, subtitle, companyName, rows } = opts;
  if (!rows.length) return;

  const doc = new jsPDF({
    orientation: rows[0].length > 5 ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const boxWidth = pageWidth - margin * 2;

  doc.setDrawColor(40, 40, 40);
  doc.setLineWidth(0.35);
  doc.rect(margin, 12, boxWidth, 24);

  doc.setTextColor(20, 20, 20);
  doc.setFont('times', 'bold');
  doc.setFontSize(12);
  doc.text(companyName || 'Pembukuan Sederhana', pageWidth / 2, 18.5, {
    align: 'center',
  });

  doc.setFontSize(11.5);
  doc.text(title, pageWidth / 2, 24, { align: 'center' });

  doc.setFont('times', 'normal');
  doc.setFontSize(10);
  doc.text(`${subtitle} · (dalam rupiah)`, pageWidth / 2, 29.5, {
    align: 'center',
  });

  const numericCols = detectNumericCols(rows);
  const head = [rows[0].map((c) => String(c))];
  const body = rows.slice(1).map((r) => r.map((c) => formatCell(c)));

  const columnStyles: Record<number, { halign: 'left' | 'right' }> = {};
  numericCols.forEach((idx) => {
    columnStyles[idx] = { halign: 'right' };
  });

  autoTable(doc, {
    head,
    body,
    startY: 36,
    margin: { left: margin, right: margin },
    theme: 'plain',
    styles: {
      font: 'times',
      fontSize: 9.5,
      cellPadding: 2.3,
      textColor: [20, 20, 20],
      lineColor: [60, 60, 60],
      lineWidth: 0.15,
    },
    headStyles: {
      fillColor: [242, 244, 248],
      textColor: [20, 20, 20],
      fontStyle: 'bold',
      lineWidth: 0.25,
    },
    columnStyles,
    didParseCell: (data) => {
      if (data.section === 'body') {
        const rawRow = rows[data.row.index + 1];
        if (rawRow && (isGroupRow(rawRow) || isTotalRow(rawRow))) {
          data.cell.styles.fontStyle = 'bold';
          if (isTotalRow(rawRow)) {
            data.cell.styles.fillColor = [248, 249, 252];
          }
        }
      }
    },
  });

  const finalY =
    (doc as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? 45;
  doc.setFont('times', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(90, 90, 90);
  doc.text(
    'Sumber: Pembukuan Sederhana',
    pageWidth / 2,
    Math.min(finalY + 7, doc.internal.pageSize.getHeight() - 10),
    { align: 'center' }
  );

  doc.save(fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`);
}

export async function downloadReportWord(
  opts: ExportReportOptions
): Promise<void> {
  const { fileName, title, subtitle, companyName, rows } = opts;
  if (!rows.length) return;

  const numericCols = detectNumericCols(rows);
  const outerBorder = { style: BorderStyle.SINGLE, size: 6, color: '222222' };
  const thinBorder = { style: BorderStyle.SINGLE, size: 4, color: '888888' };

  const headerBanner = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            borders: {
              top: outerBorder,
              bottom: outerBorder,
              left: outerBorder,
              right: outerBorder,
            },
            margins: { top: 100, bottom: 100, left: 140, right: 140 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: companyName || 'Pembukuan Sederhana',
                    bold: true,
                    size: 24,
                    font: 'Times New Roman',
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: title,
                    bold: true,
                    size: 23,
                    font: 'Times New Roman',
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: `${subtitle} · (dalam rupiah)`,
                    size: 20,
                    font: 'Times New Roman',
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const tableRows = rows.map((row, rowIdx) => {
    const isHeader = rowIdx === 0;
    const isGroup = !isHeader && isGroupRow(row);
    const isTotal = !isHeader && isTotalRow(row);

    return new TableRow({
      tableHeader: isHeader,
      children: row.map((cellVal, colIdx) => {
        const isNum = numericCols.has(colIdx);
        const text = isHeader ? String(cellVal) : formatCell(cellVal);

        return new TableCell({
          margins: { top: 70, bottom: 70, left: 100, right: 100 },
          borders: {
            top: isHeader || isTotal ? outerBorder : thinBorder,
            bottom: isTotal
              ? { style: BorderStyle.DOUBLE, size: 6, color: '222222' }
              : thinBorder,
            left: outerBorder,
            right: outerBorder,
          },
          children: [
            new Paragraph({
              alignment: isNum ? AlignmentType.RIGHT : AlignmentType.LEFT,
              children: [
                new TextRun({
                  text,
                  bold: isHeader || isGroup || isTotal,
                  color: '141414',
                  size: 20,
                  font: 'Times New Roman',
                }),
              ],
            }),
          ],
        });
      }),
    });
  });

  const doc = new Document({
    sections: [
      {
        children: [
          headerBanner,
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: tableRows,
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 160 },
            children: [
              new TextRun({
                text: 'Sumber: Pembukuan Sederhana',
                italics: true,
                size: 18,
                font: 'Times New Roman',
                color: '555555',
              }),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(
    blob,
    fileName.endsWith('.docx') ? fileName : `${fileName}.docx`
  );
}

export interface InvoicePdfOptions {
  companyName: string;
  companyNpwp?: string;
  companyAddress?: string;
  invoiceNumber: string;
  invoiceType: 'penjualan' | 'pembelian';
  dateLabel: string;
  dueDateLabel: string;
  partyName: string;
  partyNpwp?: string;
  description: string;
  subtotal: number;
  ppnTarif: number;
  ppnNominal: number;
  pphTarif: number;
  pphNominal: number;
  total: number;
  paid: number;
  remaining: number;
  statusLabel: string;
}

export function downloadInvoicePdf(opts: InvoicePdfOptions): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 16;
  const boxWidth = pageWidth - margin * 2;
  const topY = 16;

  doc.setDrawColor(40, 40, 40);
  doc.setLineWidth(0.35);

  doc.setFont('times', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(20, 20, 20);
  doc.text(opts.companyName || 'Pembukuan Sederhana', pageWidth / 2, topY + 7, {
    align: 'center',
  });

  doc.setFontSize(11.5);
  doc.text(
    opts.invoiceType === 'penjualan'
      ? 'FAKTUR PENJUALAN'
      : 'FAKTUR PEMBELIAN',
    pageWidth / 2,
    topY + 13,
    { align: 'center' }
  );

  doc.setFont('times', 'normal');
  doc.setFontSize(10);
  const subParts = [opts.invoiceNumber];
  if (opts.companyNpwp) subParts.push(`NPWP: ${opts.companyNpwp}`);
  doc.text(subParts.join(' · '), pageWidth / 2, topY + 18.5, {
    align: 'center',
  });
  doc.text('(dalam rupiah)', pageWidth / 2, topY + 23.5, { align: 'center' });

  const headerBottom = topY + 27;
  doc.line(margin, headerBottom, margin + boxWidth, headerBottom);

  let y = headerBottom + 8;
  const leftX = margin + 6;
  const rightInfoX = margin + boxWidth * 0.56;

  doc.setFont('times', 'bold');
  doc.setFontSize(10);
  doc.text(
    opts.invoiceType === 'penjualan' ? 'Kepada:' : 'Dari Pemasok:',
    leftX,
    y
  );
  doc.text('Tanggal Faktur:', rightInfoX, y);
  doc.setFont('times', 'normal');
  doc.text(opts.dateLabel, margin + boxWidth - 6, y, { align: 'right' });

  y += 5.5;
  doc.setFont('times', 'bold');
  doc.text(opts.partyName, leftX, y);
  doc.text('Jatuh Tempo:', rightInfoX, y);
  doc.setFont('times', 'normal');
  doc.text(opts.dueDateLabel, margin + boxWidth - 6, y, { align: 'right' });

  y += 5.5;
  doc.text(
    opts.partyNpwp ? `NPWP: ${opts.partyNpwp}` : 'NPWP: -',
    leftX,
    y
  );
  doc.setFont('times', 'bold');
  doc.text('Status:', rightInfoX, y);
  doc.setFont('times', 'normal');
  doc.text(opts.statusLabel, margin + boxWidth - 6, y, { align: 'right' });

  const tableRows: string[][] = [
    ['Keterangan', 'Jumlah (Rp)'],
    [opts.description, num(opts.subtotal)],
  ];
  if (opts.ppnNominal > 0) {
    tableRows.push([`PPN (${opts.ppnTarif}%)`, num(opts.ppnNominal)]);
  }
  if (opts.pphNominal > 0) {
    tableRows.push([
      `Potongan PPh 23 (${opts.pphTarif}%)`,
      `(${num(opts.pphNominal)})`,
    ]);
  }
  tableRows.push(['Total Tagihan', num(opts.total)]);
  tableRows.push(['Sudah Dibayar', `(${num(opts.paid)})`]);
  tableRows.push(['Sisa Tagihan', num(opts.remaining)]);

  autoTable(doc, {
    head: [tableRows[0]],
    body: tableRows.slice(1),
    startY: y + 7,
    margin: { left: margin + 5, right: margin + 5 },
    theme: 'plain',
    styles: {
      font: 'times',
      fontSize: 10,
      cellPadding: 2.6,
      textColor: [20, 20, 20],
      lineColor: [70, 70, 70],
      lineWidth: 0.15,
    },
    headStyles: {
      fillColor: [242, 244, 248],
      fontStyle: 'bold',
      lineWidth: 0.25,
    },
    columnStyles: {
      0: { halign: 'left' },
      1: { halign: 'right' },
    },
    didParseCell: (data) => {
      if (data.section === 'body') {
        const label = String(tableRows[data.row.index + 1]?.[0] || '');
        if (label === 'Total Tagihan' || label === 'Sisa Tagihan') {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [248, 249, 252];
        }
      }
    },
  });

  const finalY =
    (doc as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? y + 50;
  const boxBottom = Math.max(finalY + 10, headerBottom + 75);
  doc.setDrawColor(40, 40, 40);
  doc.setLineWidth(0.35);
  doc.rect(margin, topY, boxWidth, boxBottom - topY);

  doc.setFont('times', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(90, 90, 90);
  doc.text(
    opts.companyAddress
      ? `${opts.companyName} · ${opts.companyAddress}`
      : 'Sumber: Pembukuan Sederhana',
    pageWidth / 2,
    boxBottom + 6,
    { align: 'center' }
  );

  doc.save(`${opts.invoiceNumber}.pdf`);
}
