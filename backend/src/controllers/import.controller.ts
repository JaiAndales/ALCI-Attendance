import ExcelJS from 'exceljs';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { confirmImport, importTemplateHeaders, previewImport } from '../services/student-import.service.js';
import { parseImportFile } from '../utils/import-file.js';

const confirmSchema = z.object({ rows: z.array(z.object({ input: z.unknown(), studentCode: z.string().trim().max(40).optional() })).min(1).max(1000) });

export async function importTemplateController(_request: Request, response: Response) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'ALCI Connect';
  workbook.subject = 'Student import template';
  const sheet = workbook.addWorksheet('Students');
  sheet.addRow(importTemplateHeaders());
  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF142B4A' } };
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  sheet.columns.forEach(column => { column.width = 22; });
  sheet.getColumn(1).width = 26;
  sheet.getColumn(12).width = 28;
  const buffer = await workbook.xlsx.writeBuffer();
  response.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  response.setHeader('Content-Disposition', 'attachment; filename="alci-student-import-template.xlsx"');
  response.send(Buffer.from(buffer));
}

export async function importStudentsController(request: Request, response: Response) {
  const mode = request.body?.mode;
  if (mode === 'preview') {
    if (!request.file) { response.status(400).json({ error: 'Upload an Excel or CSV file to preview.' }); return; }
    const filename = request.file.originalname;
    if (!/\.(xlsx|csv)$/i.test(filename)) { response.status(415).json({ error: 'Only .xlsx and .csv files are accepted.' }); return; }
    const records = await parseImportFile(request.file.buffer, filename);
    if (records.length > 1000) { response.status(413).json({ error: 'Import is limited to 1,000 rows per file.' }); return; }
    const rows = await previewImport(records);
    response.json({ totalRecords: rows.length, validRecords: rows.filter(row => row.input && !row.errors.length).length, duplicateRecords: rows.filter(row => row.duplicate).length, rows });
    return;
  }
  if (mode === 'confirm') {
    const body = confirmSchema.parse(request.body);
    response.status(200).json(await confirmImport(body.rows));
    return;
  }
  response.status(400).json({ error: 'Set mode to preview or confirm.' });
}
