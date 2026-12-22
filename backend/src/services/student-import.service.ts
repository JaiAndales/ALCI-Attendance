import { pool } from '../db/pool.js';
import { inTransaction, insertStudent } from './student.service.js';
import { studentInputSchema, type StudentInput } from '../validation/student.js';
import { cleanCell } from '../utils/import-file.js';

export type ImportRow = { rowNumber: number; studentCode?: string; input?: StudentInput; errors: string[]; duplicate: boolean };
const aliases: Record<string, string[]> = {
  studentCode: ['studentid', 'studentcode', 'id'], firstName: ['firstname'], middleName: ['middlename'],
  lastName: ['lastname'], suffix: ['suffix'], dateOfBirth: ['dateofbirth', 'dob'], sex: ['sex'],
  grade: ['gradelevel', 'grade'], sectionName: ['section', 'sectionname'], schoolYear: ['schoolyear'],
  guardianName: ['guardianname'], guardianContactNumber: ['guardiancontactnumber', 'guardiancontact', 'contactnumber'],
  guardianRelationship: ['guardianrelationship', 'relationship'], guardianSmsEnabled: ['guardiansmsenabled', 'smsnotificationsenabled'],
  address: ['address'], profilePictureUrl: ['profilepictureurl', 'profilepicture'],
};
function key(value: unknown) { return String(value ?? '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
function normalizeRecord(record: Record<string, unknown>) {
  const lookup = new Map(Object.entries(record).map(([name, value]) => [key(name), cleanCell(value)]));
  const get = (field: string) => aliases[field].map(alias => lookup.get(alias)).find(value => value !== undefined) ?? '';
  const smsValue = get('guardianSmsEnabled').toLowerCase();
  const smsEnabled = ['true', 'yes', '1', 'enabled'].includes(smsValue) ? true
    : ['false', 'no', '0', 'disabled'].includes(smsValue) ? false
      : smsValue ? smsValue : undefined;
  return {
    studentCode: get('studentCode') || undefined,
    firstName: get('firstName'), middleName: get('middleName') || undefined,
    lastName: get('lastName'), suffix: get('suffix') || undefined,
    dateOfBirth: get('dateOfBirth') || undefined,
    sex: get('sex').toLowerCase() || 'unspecified',
    gradeName: get('grade'), sectionName: get('sectionName'), schoolYearName: get('schoolYear'),
    guardianName: get('guardianName'), guardianContactNumber: get('guardianContactNumber') || undefined,
    guardianRelationship: get('guardianRelationship')?.toLowerCase() || undefined,
    guardianSmsEnabled: smsEnabled,
    address: get('address') || undefined, profilePictureUrl: get('profilePictureUrl') || undefined,
  };
}

export async function previewImport(records: Record<string, unknown>[]) {
  const [gradesResult, yearsResult] = await Promise.all([
    pool.query<{ id: string; name: string; code: string }>('SELECT id, name, code FROM grade_levels'),
    pool.query<{ id: string; name: string }>('SELECT id, name FROM school_years'),
  ]);
  const gradeMap = new Map(gradesResult.rows.flatMap(row => [[row.name.toLowerCase(), row], [row.code.toLowerCase(), row]]));
  const yearMap = new Map(yearsResult.rows.map(row => [row.name.toLowerCase(), row]));
  const activeYear = await pool.query<{ id: string; name: string }>('SELECT id, name FROM school_years WHERE is_active LIMIT 1');
  const seenStudentIds = new Set<string>();
  const seenSignatures = new Set<string>();
  const result: ImportRow[] = [];
  for (const [index, raw] of records.entries()) {
    const row = normalizeRecord(raw);
    const errors: string[] = [];
    const grade = gradeMap.get(row.gradeName.toLowerCase());
    const year = row.schoolYearName ? yearMap.get(row.schoolYearName.toLowerCase()) : activeYear.rows[0];
    if (!grade) errors.push('Grade level is not recognized.');
    if (!year) errors.push('School year is not recognized or configured.');
    const parsed = studentInputSchema.safeParse({ ...row, gradeLevelId: grade?.id, schoolYearId: year?.id });
    if (!parsed.success) errors.push(...parsed.error.issues.map(issue => `${issue.path.join(' ')}: ${issue.message}`));
    let duplicate = false;
    if (row.studentCode) {
      const normalizedId = row.studentCode.toLowerCase();
      if (seenStudentIds.has(normalizedId)) { duplicate = true; errors.push('Student ID is duplicated in this file.'); }
      else {
        seenStudentIds.add(normalizedId);
        const existing = await pool.query('SELECT 1 FROM students WHERE lower(student_code)=lower($1) LIMIT 1', [row.studentCode]);
        if (existing.rowCount) { duplicate = true; errors.push('Student ID already exists in the database.'); }
      }
    }
    if (parsed.success) {
      const signature = [parsed.data.firstName, parsed.data.lastName, parsed.data.dateOfBirth ?? '', parsed.data.gradeLevelId].join('|').toLowerCase();
      if (seenSignatures.has(signature)) { duplicate = true; errors.push('Possible duplicate student record in this file.'); }
      else {
        seenSignatures.add(signature);
        const existing = await pool.query(
          `SELECT 1 FROM students WHERE lower(first_name)=lower($1) AND lower(last_name)=lower($2)
           AND coalesce(date_of_birth::text,'')=$3 AND grade_level_id=$4 LIMIT 1`,
          [parsed.data.firstName, parsed.data.lastName, parsed.data.dateOfBirth ?? '', parsed.data.gradeLevelId],
        );
        if (existing.rowCount) { duplicate = true; errors.push('Possible duplicate student record already exists.'); }
      }
    }
    result.push({ rowNumber: index + 2, studentCode: row.studentCode, input: parsed.success ? parsed.data : undefined, errors, duplicate });
  }
  return result;
}

export async function confirmImport(rows: Array<{ input: unknown; studentCode?: string }>) {
  const validated: Array<{ rowNumber: number; studentCode?: string; input?: StudentInput; errors: string[]; duplicate: boolean }> = [];
  const seenIds = new Set<string>();
  const seenSignatures = new Set<string>();
  for (const [index, row] of rows.entries()) {
    const parsed = studentInputSchema.safeParse(row.input);
    const errors = parsed.success ? [] : parsed.error.issues.map(issue => `${issue.path.join(' ')}: ${issue.message}`);
    const studentCode = row.studentCode?.trim() || undefined;
    let duplicate = false;
    if (studentCode) {
      const codeKey = studentCode.toLowerCase();
      if (seenIds.has(codeKey)) { duplicate = true; errors.push('Student ID is duplicated in this import.'); }
      seenIds.add(codeKey);
    }
    if (parsed.success) {
      const signature = [parsed.data.firstName, parsed.data.lastName, parsed.data.dateOfBirth ?? '', parsed.data.gradeLevelId].join('|').toLowerCase();
      if (seenSignatures.has(signature)) { duplicate = true; errors.push('Possible duplicate student record in this import.'); }
      seenSignatures.add(signature);
      const existing = await pool.query(
        `SELECT student_code FROM students WHERE
           ($1::text IS NOT NULL AND lower(student_code)=lower($1)) OR
           (lower(first_name)=lower($2) AND lower(last_name)=lower($3) AND coalesce(date_of_birth::text,'')=$4 AND grade_level_id=$5)
         LIMIT 1`,
        [studentCode ?? null, parsed.data.firstName, parsed.data.lastName, parsed.data.dateOfBirth ?? '', parsed.data.gradeLevelId],
      );
      if (existing.rowCount) {
        duplicate = true;
        errors.push(studentCode && existing.rows[0].student_code.toLowerCase() === studentCode.toLowerCase() ? 'Student ID already exists in the database.' : 'Possible duplicate student record already exists.');
      }
    }
    validated.push({ rowNumber: index + 2, studentCode, input: parsed.success ? parsed.data : undefined, errors, duplicate });
  }
  const valid = validated.filter(row => row.input && row.errors.length === 0);
  const duplicates = validated.filter(row => row.duplicate).length;
  const failed = validated.filter(row => !row.duplicate && row.errors.length > 0).length;
  const imported = await inTransaction(async client => {
    const saved: string[] = [];
    for (const row of valid) {
      const student = await insertStudent(client, row.input!, row.studentCode);
      saved.push(student.id);
    }
    return saved;
  });
  return { totalRecords: validated.length, successfullyImported: imported.length, failedRecords: failed, duplicateRecords: duplicates, errors: validated.filter(row => row.errors.length).map(row => ({ row: row.rowNumber, errors: row.errors })) };
}

export function importTemplateHeaders() {
  return ['Student ID (optional)', 'First Name', 'Middle Name', 'Last Name', 'Suffix', 'Date of Birth', 'Sex', 'Grade Level', 'Section', 'School Year (optional)', 'Guardian Name', 'Guardian Contact Number (optional, +639XXXXXXXXX or 09XXXXXXXXX)', 'Guardian Relationship (optional)', 'Guardian SMS Enabled (optional: yes/no)', 'Address', 'Profile Picture URL (optional)'];
}
