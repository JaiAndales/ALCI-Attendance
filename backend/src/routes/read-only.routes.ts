import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool.js';
import { requireAdmin } from '../middleware/auth.js';
import { asyncRoute } from '../utils/async-route.js';

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional();
const studentSearchSchema = z.string().trim().max(120).optional();

export const readOnlyRouter = Router();
readOnlyRouter.use(requireAdmin);
readOnlyRouter.get('/attendance-records', asyncRoute(async (request, response) => {
  const date = dateSchema.parse(request.query.date);
  const search = studentSearchSchema.parse(request.query.search);
  const values: unknown[] = [];
  const conditions: string[] = [];
  if (date) { values.push(date); conditions.push(`ar.attendance_date=$${values.length}`); }
  if (search) { values.push(`%${search}%`); conditions.push(`(s.student_code ILIKE $${values.length} OR concat_ws(' ',s.first_name,s.middle_name,s.last_name) ILIKE $${values.length})`); }
  const result = await pool.query(
    `SELECT ar.id, ar.attendance_date, ar.time_in, ar.time_out, ar.status, s.id AS student_id,
       s.student_code, concat_ws(' ',s.first_name,s.middle_name,s.last_name) AS student_name,
       gl.name AS grade_level, sec.name AS section
     FROM attendance_records ar JOIN students s ON s.id=ar.student_id
     JOIN grade_levels gl ON gl.id=s.grade_level_id JOIN sections sec ON sec.id=s.section_id
     ${conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''} ORDER BY ar.attendance_date DESC, ar.time_in DESC NULLS LAST LIMIT 500`, values,
  );
  response.json(result.rows);
}));
readOnlyRouter.get('/incomplete-attendance', asyncRoute(async (_request, response) => {
  const result = await pool.query(
    `SELECT ar.id, ar.attendance_date, ar.time_in, ar.status, s.student_code,
      concat_ws(' ',s.first_name,s.middle_name,s.last_name) AS student_name, gl.name AS grade_level, sec.name AS section
     FROM attendance_records ar JOIN students s ON s.id=ar.student_id
     JOIN grade_levels gl ON gl.id=s.grade_level_id JOIN sections sec ON sec.id=s.section_id
     WHERE ar.time_in IS NOT NULL AND ar.time_out IS NULL ORDER BY ar.attendance_date DESC, ar.time_in DESC LIMIT 500`,
  );
  response.json(result.rows);
}));
