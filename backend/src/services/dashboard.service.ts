import { pool } from '../db/pool.js';
import { listStudents } from './student.service.js';
import { attendanceStats } from './attendance.service.js';

export async function dashboardStats() {
  const [students, attendance, recent, byDay, today, liveAttendance] = await Promise.all([
    pool.query<{ status: string; count: string }>('SELECT status, count(*)::text AS count FROM students GROUP BY status'),
    pool.query<{ count: string }>('SELECT count(*)::text AS count FROM attendance_records'),
    listStudents({ page: 1, pageSize: 5 }),
    pool.query<{ day: string; total: string; present: string; absent: string; incomplete: string }>(
      `WITH dates AS (
         SELECT generate_series((clock_timestamp() AT TIME ZONE 'Asia/Manila')::date - interval '6 days', (clock_timestamp() AT TIME ZONE 'Asia/Manila')::date, interval '1 day')::date AS day
       )
       SELECT dates.day::text, count(ar.id)::text AS total,
         count(ar.id) FILTER (WHERE ar.status IN ('present','late'))::text AS present,
         count(ar.id) FILTER (WHERE ar.status IN ('absent','excused'))::text AS absent,
         count(ar.id) FILTER (WHERE ar.time_in IS NOT NULL AND ar.time_out IS NULL)::text AS incomplete
       FROM dates LEFT JOIN attendance_records ar ON ar.attendance_date=dates.day
       GROUP BY dates.day ORDER BY dates.day`,
    ),
    pool.query<{ present: string; absent: string; inside: string; incomplete: string }>(
      `SELECT count(*) FILTER (WHERE status IN ('present','late'))::text AS present,
        count(*) FILTER (WHERE status IN ('absent','excused'))::text AS absent,
        count(*) FILTER (WHERE time_in IS NOT NULL AND time_out IS NULL)::text AS inside,
        count(*) FILTER (WHERE time_in IS NOT NULL AND time_out IS NULL)::text AS incomplete
       FROM attendance_records WHERE attendance_date=(clock_timestamp() AT TIME ZONE 'Asia/Manila')::date`,
    ),
    attendanceStats(),
  ]);
  const counts = new Map(students.rows.map(row => [row.status, Number(row.count)]));
  return {
    students: {
      total: [...counts.values()].reduce((sum, count) => sum + count, 0),
      active: counts.get('active') ?? 0,
      inactive: counts.get('inactive') ?? 0,
      graduated: counts.get('graduated') ?? 0,
      transferred: counts.get('transferred') ?? 0,
      archived: counts.get('archived') ?? 0,
    },
    attendanceRecords: Number(attendance.rows[0].count),
    recentRegistrations: recent.data,
    attendanceByDay: byDay.rows.map(row => ({ day: row.day, total: Number(row.total), present: Number(row.present), absent: Number(row.absent), incomplete: Number(row.incomplete) })),
    todayAttendance: { present: Number(today.rows[0].present), absent: Number(today.rows[0].absent), inside: Number(today.rows[0].inside), incomplete: Number(today.rows[0].incomplete) },
    liveAttendance,
  };
}

export async function schoolOptions() {
  const [years, grades, sections] = await Promise.all([
    pool.query('SELECT id, name, start_year, end_year, is_active FROM school_years ORDER BY start_year DESC'),
    pool.query('SELECT id, code, name, sort_order FROM grade_levels ORDER BY sort_order'),
    pool.query(`SELECT sec.id, sec.name, sec.grade_level_id, sec.school_year_id
                FROM sections sec JOIN school_years sy ON sy.id=sec.school_year_id WHERE sy.is_active ORDER BY sec.name`),
  ]);
  return { schoolYears: years.rows, gradeLevels: grades.rows, sections: sections.rows };
}
