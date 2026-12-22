import { createHash, timingSafeEqual } from 'node:crypto';
import { pool } from '../db/pool.js';
import { queueAttendanceSms } from './sms.service.js';

export type ScanResult = {
  ok: boolean;
  code: 'time_in' | 'time_out' | 'invalid_qr' | 'inactive_student' | 'not_eligible' | 'already_timed_in' | 'already_completed';
  message: string;
  action?: 'TIME-IN' | 'TIME-OUT';
  student?: {
    id: string; student_code: string; first_name: string; middle_name: string | null;
    last_name: string; suffix: string | null; profile_picture_url: string | null;
    grade_level: string; section: string;
  };
  attendance?: { id: string; attendance_date: string; time_in: string | null; time_out: string | null; status: string };
};

function equalHash(left: string, right: string) {
  const a = Buffer.from(left, 'hex');
  const b = Buffer.from(right, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

const rejected = (code: ScanResult['code'], message: string): ScanResult => ({ ok: false, code, message });
async function logRejectedScan(client: import('pg').PoolClient, scannerAccountId: string | null, code: ScanResult['code'], studentId: string | null = null) {
  await client.query('INSERT INTO attendance_scan_events(scanner_account_id,student_id,result_status) VALUES($1,$2,$3)', [scannerAccountId,studentId,code]);
}

export async function recordQrScan(token: string): Promise<ScanResult> {
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const studentResult = await client.query<{
      id: string; student_code: string; first_name: string; middle_name: string | null;
      last_name: string; suffix: string | null; profile_picture_url: string | null;
      status: string; is_current_year: boolean; grade_level: string; section: string; qr_token_hash: string;
      guardian_id: string | null; guardian_contact_number: string | null; guardian_sms_enabled: boolean;
    }>(
      `SELECT s.id, s.student_code, s.first_name, s.middle_name, s.last_name, s.suffix,
              s.profile_picture_url, s.status, sy.is_active AS is_current_year,
              s.guardian_id, g.contact_number AS guardian_contact_number,
              coalesce(g.sms_notifications_enabled,false) AS guardian_sms_enabled,
              gl.name AS grade_level, sec.name AS section, s.qr_token_hash
       FROM students s
       LEFT JOIN guardians g ON g.id=s.guardian_id
       JOIN school_years sy ON sy.id=s.school_year_id
       JOIN grade_levels gl ON gl.id=s.grade_level_id
       JOIN sections sec ON sec.id=s.section_id
       WHERE s.qr_token_hash=$1
       FOR UPDATE OF s`, [tokenHash],
    );
    const student = studentResult.rows[0];
    if (!student || !equalHash(student.qr_token_hash, tokenHash)) {
      await logRejectedScan(client,null,'invalid_qr'); await client.query('COMMIT');
      return rejected('invalid_qr', 'INVALID QR CODE');
    }
    if (student.status !== 'active') {
      await logRejectedScan(client,null,'inactive_student',student.id); await client.query('COMMIT');
      return rejected('inactive_student', 'STUDENT ACCOUNT IS INACTIVE');
    }
    if (!student.is_current_year) {
      await logRejectedScan(client,null,'not_eligible',student.id); await client.query('COMMIT');
      return rejected('not_eligible', 'STUDENT IS NOT ENROLLED IN THE ACTIVE SCHOOL YEAR');
    }

    const clock = await client.query<{ attendance_date: string; captured_at: string }>(
      `SELECT (clock_timestamp() AT TIME ZONE 'Asia/Manila')::date::text AS attendance_date,
              clock_timestamp()::text AS captured_at`,
    );
    const { attendance_date: attendanceDate, captured_at: capturedAt } = clock.rows[0];
    let attendance = await client.query<{ id: string; attendance_date: string; time_in: string | null; time_out: string | null; status: string; created_at: string }>(
      `SELECT id, attendance_date::text, time_in, time_out, status, created_at
       FROM attendance_records WHERE student_id=$1 AND attendance_date=$2::date FOR UPDATE`, [student.id, attendanceDate],
    );
    let action: 'TIME-IN' | 'TIME-OUT';
    let insertedTimeIn = false;
    if (!attendance.rowCount) {
      attendance = await client.query(
        `INSERT INTO attendance_records (student_id, attendance_date, time_in, status)
         VALUES ($1,$2::date,$3::timestamptz,'incomplete')
         ON CONFLICT (student_id, attendance_date) DO NOTHING
         RETURNING id, attendance_date::text, time_in, time_out, status, created_at`,
        [student.id, attendanceDate, capturedAt],
      );
      if (attendance.rowCount) {
        insertedTimeIn = true;
        action = 'TIME-IN';
      } else {
        attendance = await client.query(
          `SELECT id, attendance_date::text, time_in, time_out, status, created_at
           FROM attendance_records WHERE student_id=$1 AND attendance_date=$2::date FOR UPDATE`, [student.id, attendanceDate],
        );
        action = 'TIME-IN';
      }
    } else {
      action = 'TIME-IN';
    }

    let row = attendance.rows[0];
    if (insertedTimeIn) {
      action = 'TIME-IN';
    } else if (!row.time_in) {
      const updated = await client.query(
        `UPDATE attendance_records SET time_in=$2::timestamptz, status='incomplete'
         WHERE id=$1 AND time_in IS NULL
         RETURNING id, attendance_date::text, time_in, time_out, status, created_at`, [row.id, capturedAt],
      );
      row = updated.rows[0] ?? row;
      action = 'TIME-IN';
    } else if (row.time_out) {
      await logRejectedScan(client,null,'already_completed',student.id); await client.query('COMMIT');
      return rejected('already_completed', 'ATTENDANCE ALREADY COMPLETED FOR TODAY');
    } else {
      const duplicateWindow = await client.query<{ recent: boolean }>(
        `SELECT $1::timestamptz > clock_timestamp() - interval '30 seconds' AS recent`, [row.time_in],
      );
      if (duplicateWindow.rows[0].recent) {
        await logRejectedScan(client,null,'already_timed_in',student.id); await client.query('COMMIT');
        return rejected('already_timed_in', 'TIME-IN ALREADY RECORDED');
      }
      const updated = await client.query(
        `UPDATE attendance_records SET time_out=$2::timestamptz, status='present'
         WHERE id=$1 AND time_out IS NULL
         RETURNING id, attendance_date::text, time_in, time_out, status, created_at`, [row.id, capturedAt],
      );
      row = updated.rows[0] ?? row;
      action = 'TIME-OUT';
    }
    await client.query('INSERT INTO attendance_scan_events(attendance_record_id,student_id,scanner_account_id,action,result_status,scanned_at) VALUES($1,$2,NULL,$3,\'SUCCESS\',$4) ON CONFLICT(attendance_record_id,action) DO NOTHING', [row.id,student.id,action,action === 'TIME-IN' ? row.time_in : row.time_out]);
    await client.query('COMMIT');
    const scanResult: ScanResult = {
      ok: true,
      code: action === 'TIME-IN' ? 'time_in' : 'time_out',
      message: action === 'TIME-IN' ? 'TIME-IN RECORDED SUCCESSFULLY' : 'TIME-OUT RECORDED SUCCESSFULLY',
      action,
      student: {
        id: student.id, student_code: student.student_code, first_name: student.first_name,
        middle_name: student.middle_name, last_name: student.last_name, suffix: student.suffix,
        profile_picture_url: student.profile_picture_url, grade_level: student.grade_level, section: student.section,
      },
      attendance: { id: row.id, attendance_date: row.attendance_date, time_in: row.time_in, time_out: row.time_out, status: row.status },
    };
    const occurredAt = action === 'TIME-IN' ? row.time_in : row.time_out;
    if (occurredAt && student.guardian_id && student.guardian_sms_enabled && student.guardian_contact_number) {
      void queueAttendanceSms({
        attendanceRecordId: row.id,
        studentId: student.id,
        guardianId: student.guardian_id,
        studentName: [student.first_name, student.middle_name, student.last_name, student.suffix].filter(Boolean).join(' '),
        recipientPhone: student.guardian_contact_number,
        smsEnabled: student.guardian_sms_enabled,
        notificationType: action === 'TIME-IN' ? 'TIME_IN' : 'TIME_OUT',
        occurredAt,
      }).catch(error => {
        const code = typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string' ? error.code : 'unknown';
        console.error(`Could not queue the attendance SMS notification (database error code: ${code}).`);
      });
    }
    return scanResult;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function attendanceStats() {
  const result = await pool.query<{ active: string; timed_in: string; timed_out: string; incomplete: string }>(
    `WITH today AS (SELECT (clock_timestamp() AT TIME ZONE 'Asia/Manila')::date AS day)
     SELECT count(s.id)::text AS active,
       count(ar.id) FILTER (WHERE ar.time_in IS NOT NULL)::text AS timed_in,
       count(ar.id) FILTER (WHERE ar.time_out IS NOT NULL)::text AS timed_out,
       count(ar.id) FILTER (WHERE ar.time_in IS NOT NULL AND ar.time_out IS NULL)::text AS incomplete
     FROM students s JOIN school_years sy ON sy.id=s.school_year_id CROSS JOIN today
     LEFT JOIN attendance_records ar ON ar.student_id=s.id AND ar.attendance_date=today.day
     WHERE s.status='active' AND sy.is_active=true`,
  );
  const row = result.rows[0];
  const activeStudents = Number(row.active);
  const timedIn = Number(row.timed_in);
  return { attendanceDate: await manilaToday(), activeStudents, timedIn, timedOut: Number(row.timed_out), incomplete: Number(row.incomplete), notScanned: Math.max(0, activeStudents - timedIn) };
}

export async function manilaToday() {
  const result = await pool.query<{ day: string }>(`SELECT (clock_timestamp() AT TIME ZONE 'Asia/Manila')::date::text AS day`);
  return result.rows[0].day;
}

export async function attendanceRecords(filters: { date?: string; from?: string; to?: string; search?: string; gradeLevelId?: string; sectionId?: string; status?: string }) {
  const values: unknown[] = [];
  const conditions: string[] = [];
  const add = (value: unknown) => { values.push(value); return `$${values.length}`; };
  const dailyView = !filters.from && !filters.to;
  const dayParam = dailyView ? add(filters.date ?? (await manilaToday())) : undefined;
  if (!dailyView && filters.from) conditions.push(`ar.attendance_date>=${add(filters.from)}::date`);
  if (!dailyView && filters.to) conditions.push(`ar.attendance_date<=${add(filters.to)}::date`);
  if (filters.search) { const p = add(`%${filters.search}%`); conditions.push(`(s.student_code ILIKE ${p} OR concat_ws(' ',s.first_name,s.middle_name,s.last_name,s.suffix) ILIKE ${p})`); }
  if (filters.gradeLevelId) conditions.push(`s.grade_level_id=${add(filters.gradeLevelId)}`);
  if (filters.sectionId) conditions.push(`s.section_id=${add(filters.sectionId)}`);
  const computedStatus = `CASE WHEN ar.id IS NULL THEN 'no_record' WHEN ar.time_in IS NOT NULL AND ar.time_out IS NULL THEN 'incomplete' WHEN ar.time_in IS NOT NULL AND ar.time_out IS NOT NULL THEN 'present' ELSE ar.status END`;
  if (filters.status) conditions.push(`${computedStatus}=${add(filters.status)}`);
  const dateExpression = dailyView ? `${dayParam}::date` : 'ar.attendance_date';
  const scopeConditions = [...conditions];
  if (dailyView) scopeConditions.push('s.status=\'active\'', 'sy.is_active=true');
  const result = await pool.query(
    `SELECT ar.id, s.id AS student_id, s.student_code,
       concat_ws(' ',s.first_name,s.middle_name,s.last_name,s.suffix) AS student_name,
       gl.name AS grade_level, sec.name AS section,
       ${dateExpression}::text AS attendance_date,
       ar.time_in, ar.time_out, ${computedStatus} AS status,
       (SELECT string_agg(DISTINCT e.action || ': ' || a.display_name, ', ' ORDER BY e.action || ': ' || a.display_name)
        FROM attendance_scan_events e JOIN administrators a ON a.id=e.scanner_account_id WHERE e.attendance_record_id=ar.id) AS scanned_by
     FROM students s JOIN school_years sy ON sy.id=s.school_year_id
     JOIN grade_levels gl ON gl.id=s.grade_level_id JOIN sections sec ON sec.id=s.section_id
     ${dailyView
       ? `LEFT JOIN attendance_records ar ON ar.student_id=s.id AND ar.attendance_date=${dayParam}::date`
       : 'JOIN attendance_records ar ON ar.student_id=s.id'}
     ${scopeConditions.length ? `WHERE ${scopeConditions.join(' AND ')}` : ''}
     ORDER BY ar.time_in DESC NULLS LAST, s.last_name, s.first_name LIMIT 1000`, values,
  );
  return result.rows;
}

export async function studentAttendanceHistory(studentId: string, from?: string, to?: string) {
  const values: unknown[] = [studentId];
  const conditions = ['student_id=$1'];
  if (from) { values.push(from); conditions.push(`attendance_date >= $${values.length}::date`); }
  if (to) { values.push(to); conditions.push(`attendance_date <= $${values.length}::date`); }
  const result = await pool.query(
    `SELECT id, attendance_date::text, time_in, time_out,
      CASE WHEN time_in IS NOT NULL AND time_out IS NULL THEN 'incomplete'
           WHEN time_in IS NOT NULL AND time_out IS NOT NULL THEN 'present' ELSE status END AS status
     FROM attendance_records WHERE ${conditions.join(' AND ')} ORDER BY attendance_date DESC LIMIT 1000`, values,
  );
  return result.rows;
}
