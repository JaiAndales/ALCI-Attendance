import ExcelJS from 'exceljs';
import { parse as parseCsv } from 'csv-parse/sync';

export function cleanCell(value: unknown) {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (value && typeof value === 'object' && 'text' in value) return String((value as { text: unknown }).text ?? '').trim();
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

export async function parseImportFile(buffer: Buffer, filename: string) {
  if (filename.toLowerCase().endsWith('.csv')) {
    return parseCsv(buffer, { columns: true, bom: true, skip_empty_lines: true, trim: true, relax_column_count: true }) as Record<string, unknown>[];
  }
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as never);
  const sheet = workbook.worksheets[0];
  if (!sheet || sheet.rowCount < 2) return [];
  const headerCells: unknown[] = [];
  sheet.getRow(1).eachCell({ includeEmpty: true }, (cell, column) => { headerCells[column - 1] = cell.value; });
  const headers = headerCells.map(cleanCell);
  const records: Record<string, unknown>[] = [];
  for (let rowIndex = 2; rowIndex <= sheet.rowCount; rowIndex++) {
    const row = sheet.getRow(rowIndex);
    const cells: unknown[] = [];
    row.eachCell({ includeEmpty: true }, (cell, column) => { cells[column - 1] = cell.value; });
    if (cells.every(value => cleanCell(value) === '')) continue;
    const record: Record<string, unknown> = {};
    headers.forEach((header, index) => { if (header) record[header] = row.getCell(index + 1).value; });
    records.push(record);
  }
  return records;
}
