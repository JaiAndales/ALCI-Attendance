import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { parseImportFile } from './import-file.js';

describe('student import parsing', () => {
  it('parses CSV headers and rows', async () => {
    const rows = await parseImportFile(Buffer.from('First Name,Last Name,Grade Level\nSample,Student,Grade 1\n'), 'students.csv');
    expect(rows).toEqual([{ 'First Name': 'Sample', 'Last Name': 'Student', 'Grade Level': 'Grade 1' }]);
  });
  it('parses Excel workbook rows and skips empty rows', async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Students');
    sheet.addRow(['First Name', 'Last Name']);
    sheet.addRow(['Sample', 'Student']);
    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
    const rows = await parseImportFile(buffer, 'students.xlsx');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ 'First Name': 'Sample', 'Last Name': 'Student' });
  });
});
