import type { Request, Response } from 'express';
import { dashboardStats, schoolOptions } from '../services/dashboard.service.js';
import { z } from 'zod';
import { pool } from '../db/pool.js';

export async function dashboardStatsController(_request: Request, response: Response) {
  response.json(await dashboardStats());
}
export async function schoolOptionsController(_request: Request, response: Response) {
  response.json(await schoolOptions());
}
export async function attendanceReportController(request: Request, response: Response) {
  const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
  const query = z.object({ from: date, to: date, period: z.enum(['daily','weekly','monthly']).default('daily') }).parse(request.query);
  if (query.from > query.to) { response.status(400).json({ error: 'The start date must be before the end date.' }); return; }
  const bucket = query.period === 'monthly' ? "date_trunc('month', attendance_date)::date" : query.period === 'weekly' ? "date_trunc('week', attendance_date)::date" : 'attendance_date';
  const result = await pool.query(
    `SELECT ${bucket}::text AS period_start, count(*)::int AS total,
      count(*) FILTER (WHERE status='present')::int AS present,
      count(*) FILTER (WHERE status='late')::int AS late,
      count(*) FILTER (WHERE status='absent')::int AS absent,
      count(*) FILTER (WHERE status='excused')::int AS excused,
      count(*) FILTER (WHERE status='incomplete')::int AS incomplete
     FROM attendance_records WHERE attendance_date BETWEEN $1::date AND $2::date
     GROUP BY ${bucket} ORDER BY ${bucket}`,
    [query.from, query.to],
  );
  response.json({ from: query.from, to: query.to, period: query.period, rows: result.rows });
}
