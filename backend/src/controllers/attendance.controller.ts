import { z } from 'zod';
import type { Request, Response } from 'express';
import { attendanceRecords, attendanceStats, manilaToday, recordQrScan, studentAttendanceHistory } from '../services/attendance.service.js';

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional();
const filtersSchema = z.object({
  date: dateSchema,
  from: dateSchema,
  to: dateSchema,
  search: z.string().trim().max(120).optional(),
  gradeLevelId: z.uuid().optional(),
  sectionId: z.uuid().optional(),
  status: z.enum(['present', 'incomplete', 'no_record', 'absent', 'late', 'excused']).optional(),
}).refine(value => !value.date || (!value.from && !value.to), 'Use one date or a date range.');

export async function scanAttendanceController(request: Request, response: Response) {
  const { token } = z.object({ token: z.string().trim().min(32).max(512) }).parse(request.body);
  response.setHeader('Cache-Control', 'no-store');
  response.status(200).json(await recordQrScan(token));
}

export async function todayAttendanceController(_request: Request, response: Response) {
  response.setHeader('Cache-Control', 'no-store');
  const date = await manilaToday();
  response.json(await attendanceRecords({ date }));
}

export async function attendanceRecordsController(request: Request, response: Response) {
  const filters = filtersSchema.parse(request.query);
  if (filters.from && filters.to && filters.from > filters.to) {
    response.status(400).json({ error: 'The start date must be on or before the end date.' });
    return;
  }
  response.json(await attendanceRecords(filters));
}

export async function attendanceStatsController(_request: Request, response: Response) {
  response.setHeader('Cache-Control', 'no-store');
  response.json(await attendanceStats());
}

export async function studentAttendanceHistoryController(request: Request, response: Response) {
  const query = z.object({ from: dateSchema, to: dateSchema }).parse(request.query);
  const studentId = z.uuid().safeParse(request.params.id);
  if (!studentId.success) { response.status(400).json({ error: 'Student ID is invalid.' }); return; }
  if (query.from && query.to && query.from > query.to) {
    response.status(400).json({ error: 'The start date must be on or before the end date.' });
    return;
  }
  response.json(await studentAttendanceHistory(studentId.data, query.from, query.to));
}
