import { randomBytes, randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { pool } from '../db/pool.js';
import { config } from '../config/env.js';
import type { StudentInput } from '../validation/student.js';
import { deriveQrToken, hashQrToken } from '../security/qr-token.js';
import { formatStudentCode } from '../utils/student-id.js';

const studentSelect = `
  SELECT s.id, s.student_code, s.first_name, s.middle_name, s.last_name, s.suffix,
         s.date_of_birth::text AS date_of_birth, s.sex, s.grade_level_id, gl.name AS grade_level,
         s.section_id, sec.name AS section, s.school_year_id, sy.name AS school_year,
         s.guardian_id, g.full_name AS guardian_name, g.relationship AS guardian_relationship,
         g.contact_number AS guardian_contact_number, g.sms_notifications_enabled AS guardian_sms_enabled,
         s.address, s.profile_picture_url, s.status, s.created_at, s.updated_at
  FROM students s
  JOIN grade_levels gl ON gl.id = s.grade_level_id
  JOIN sections sec ON sec.id = s.section_id
  JOIN school_years sy ON sy.id = s.school_year_id
  LEFT JOIN guardians g ON g.id = s.guardian_id`;

async function nextStudentCode(client: PoolClient, schoolYearId: string) {
  const year = await client.query<{ end_year: number }>('SELECT end_year FROM school_years WHERE id = $1', [schoolYearId]);
  if (!year.rowCount) throw Object.assign(new Error('School year not found.'), { status: 400 });
  const counter = await client.query<{ number: number }>(
    `INSERT INTO student_id_counters (school_year_id, next_number) VALUES ($1, 2)
     ON CONFLICT (school_year_id) DO UPDATE SET next_number = student_id_counters.next_number + 1, updated_at = now()
     RETURNING next_number - 1 AS number`, [schoolYearId],
  );
  return formatStudentCode(year.rows[0].end_year, counter.rows[0].number);
}

async function ensureSection(client: PoolClient, input: Pick<StudentInput, 'gradeLevelId' | 'schoolYearId' | 'sectionName'>) {
  const result = await client.query<{ id: string }>(
    `INSERT INTO sections (school_year_id, grade_level_id, name) VALUES ($1, $2, $3)
     ON CONFLICT (school_year_id, grade_level_id, name) DO UPDATE SET name = EXCLUDED.name
     RETURNING id`, [input.schoolYearId, input.gradeLevelId, input.sectionName],
  );
  return result.rows[0].id;
}

async function ensureGuardian(client: PoolClient, name: string, contact: string | null, relationship: string, smsEnabled: boolean, existingId?: string | null) {
  if (existingId) {
    const updated = await client.query<{ id: string }>(
      'UPDATE guardians SET full_name=$2, contact_number=$3, relationship=$4, sms_notifications_enabled=$5 WHERE id=$1 RETURNING id',
      [existingId, name, contact, relationship, smsEnabled],
    );
    if (updated.rowCount) return updated.rows[0].id;
  }
  const inserted = await client.query<{ id: string }>(
    'INSERT INTO guardians (full_name, contact_number, relationship, sms_notifications_enabled) VALUES ($1,$2,$3,$4) RETURNING id',
    [name, contact, relationship, smsEnabled],
  );
  return inserted.rows[0].id;
}

async function insertStudent(client: PoolClient, input: StudentInput, studentCode?: string) {
  const id = randomUUID();
  const code = studentCode || await nextStudentCode(client, input.schoolYearId);
  if (studentCode) {
    const schoolYear = await client.query<{ end_year: number }>('SELECT end_year FROM school_years WHERE id=$1', [input.schoolYearId]);
    const matched = code.match(new RegExp(`^ALCI-${schoolYear.rows[0]?.end_year}-(\\d{4,})$`, 'i'));
    const importedNumber = matched ? Number(matched[1]) : 0;
    if (Number.isSafeInteger(importedNumber) && importedNumber > 0 && importedNumber < 2_147_483_646) {
      await client.query(
        `INSERT INTO student_id_counters (school_year_id, next_number) VALUES ($1,$2)
         ON CONFLICT (school_year_id) DO UPDATE SET next_number=GREATEST(student_id_counters.next_number, EXCLUDED.next_number), updated_at=now()`,
        [input.schoolYearId, importedNumber + 1],
      );
    }
  }
  const sectionId = await ensureSection(client, input);
  const guardianId = await ensureGuardian(client, input.guardianName, input.guardianContactNumber, input.guardianRelationship, input.guardianSmsEnabled);
  const nonce = randomBytes(32);
  const qrToken = deriveQrToken(id, nonce, config.qrTokenSecret);
  await client.query(
    `INSERT INTO students
      (id, student_code, first_name, middle_name, last_name, suffix, date_of_birth, sex,
       grade_level_id, section_id, school_year_id, guardian_id, address, profile_picture_url,
       qr_nonce, qr_token_hash)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
    [id, code, input.firstName, input.middleName, input.lastName, input.suffix, input.dateOfBirth ?? null,
      input.sex, input.gradeLevelId, sectionId, input.schoolYearId, guardianId, input.address,
      input.profilePictureUrl, nonce, hashQrToken(qrToken)],
  );
  return { id, studentCode: code, qrToken };
}

async function inTransaction<T>(work: (client: PoolClient) => Promise<T>) {
  const client = await pool.connect();
  try { await client.query('BEGIN'); const result = await work(client); await client.query('COMMIT'); return result; }
  catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}

export async function createStudent(input: StudentInput) {
  return inTransaction(async client => {
    const created = await insertStudent(client, input);
    return getStudentById(created.id, client);
  });
}

export async function updateStudent(id: string, input: StudentInput) {
  return inTransaction(async client => {
    const current = await client.query<{ guardian_id: string | null }>('SELECT guardian_id FROM students WHERE id = $1 FOR UPDATE', [id]);
    if (!current.rowCount) return null;
    const sectionId = await ensureSection(client, input);
    const guardianId = await ensureGuardian(client, input.guardianName, input.guardianContactNumber, input.guardianRelationship, input.guardianSmsEnabled, current.rows[0].guardian_id);
    await client.query(
      `UPDATE students SET first_name=$2, middle_name=$3, last_name=$4, suffix=$5, date_of_birth=$6, sex=$7,
        grade_level_id=$8, section_id=$9, school_year_id=$10, guardian_id=$11, address=$12, profile_picture_url=$13
       WHERE id=$1`,
      [id, input.firstName, input.middleName, input.lastName, input.suffix, input.dateOfBirth ?? null,
        input.sex, input.gradeLevelId, sectionId, input.schoolYearId, guardianId, input.address, input.profilePictureUrl],
    );
    return getStudentById(id, client);
  });
}

export async function updateStudentStatus(id: string, status: string) {
  const result = await pool.query(
    `UPDATE students SET status=$2, archived_at=CASE WHEN $2='archived' THEN now() ELSE NULL END WHERE id=$1 RETURNING id`, [id, status],
  );
  return result.rowCount ? getStudentById(id) : null;
}

export async function getStudentById(id: string, client: PoolClient | typeof pool = pool) {
  const result = await client.query(`${studentSelect} WHERE s.id = $1 LIMIT 1`, [id]);
  return result.rows[0] ?? null;
}

export async function listStudents(filters: { search?: string; gradeLevelId?: string; sectionId?: string; status?: string; page: number; pageSize: number }) {
  const values: unknown[] = [];
  const conditions: string[] = [];
  const add = (value: unknown) => { values.push(value); return `$${values.length}`; };
  if (filters.search) { const value = add(`%${filters.search}%`); conditions.push(`(s.student_code ILIKE ${value} OR concat_ws(' ', s.first_name, s.middle_name, s.last_name, s.suffix) ILIKE ${value})`); }
  if (filters.gradeLevelId) conditions.push(`s.grade_level_id = ${add(filters.gradeLevelId)}`);
  if (filters.sectionId) conditions.push(`s.section_id = ${add(filters.sectionId)}`);
  if (filters.status) conditions.push(`s.status = ${add(filters.status)}`);
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const count = await pool.query<{ total: string }>(`SELECT count(*)::text AS total FROM students s ${where}`, values);
  const limitParam = add(filters.pageSize); const offsetParam = add((filters.page - 1) * filters.pageSize);
  const rows = await pool.query(`${studentSelect} ${where} ORDER BY s.created_at DESC LIMIT ${limitParam} OFFSET ${offsetParam}`, values);
  return { data: rows.rows, pagination: { page: filters.page, pageSize: filters.pageSize, total: Number(count.rows[0].total) } };
}

export async function getStudentQr(id: string, regenerate = false) {
  return inTransaction(async client => {
    const found = await client.query<{ qr_nonce: Buffer; qr_generation: number }>('SELECT qr_nonce, qr_generation FROM students WHERE id=$1 FOR UPDATE', [id]);
    if (!found.rowCount) return null;
    const nonce = regenerate ? randomBytes(32) : found.rows[0].qr_nonce;
    const generation = regenerate ? found.rows[0].qr_generation + 1 : found.rows[0].qr_generation;
    const token = deriveQrToken(id, nonce, config.qrTokenSecret);
    if (regenerate) await client.query('UPDATE students SET qr_nonce=$2, qr_token_hash=$3, qr_generation=$4 WHERE id=$1', [id, nonce, hashQrToken(token), generation]);
    return { token, generation };
  });
}

export async function lookupStudentCode(studentCode: string) {
  const result = await pool.query<{ id: string; qr_token_hash: string }>('SELECT id, qr_token_hash FROM students WHERE student_code=$1', [studentCode]);
  return result.rows[0] ?? null;
}

export { inTransaction, insertStudent };
