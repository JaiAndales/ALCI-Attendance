import bcrypt from 'bcryptjs';
import { pool } from './pool.js';
import { schemaSql } from './schema.js';
import { config } from '../config/env.js';

const gradeLevels = [
  ['NUR', 'Nursery', 0], ['PREK', 'Pre-Kindergarten', 1], ['K', 'Kindergarten', 2],
  ...Array.from({ length: 12 }, (_, index) => [`G${index + 1}`, `Grade ${index + 1}`, index + 3] as [string, string, number]),
] as const;

export async function initializeDatabase() {
  const [startYear, endYear] = config.currentSchoolYear.split('-').map(Number);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Render can briefly run overlapping instances during deploys. Serialize
    // schema setup and seeding so their DDL and school-year updates cannot race.
    await client.query('SELECT pg_advisory_xact_lock(20261222, 1)');
    await client.query(schemaSql);
    await client.query('UPDATE school_years SET is_active = false WHERE is_active = true AND name <> $1', [config.currentSchoolYear]);
    const year = await client.query<{ id: string }>(
      `INSERT INTO school_years (name, start_year, end_year, is_active)
       VALUES ($1, $2, $3, true)
       ON CONFLICT (name) DO UPDATE SET is_active = true
       RETURNING id`,
      [config.currentSchoolYear, startYear, endYear],
    );
    await client.query('INSERT INTO student_id_counters (school_year_id) VALUES ($1) ON CONFLICT (school_year_id) DO NOTHING', [year.rows[0].id]);
    for (const [code, name, sortOrder] of gradeLevels) {
      await client.query(
        `INSERT INTO grade_levels (code, name, sort_order) VALUES ($1, $2, $3)
         ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, sort_order = EXCLUDED.sort_order`,
        [code, name, sortOrder],
      );
    }
    const passwordHash = await bcrypt.hash(config.adminPassword, 12);
    await client.query(
      `INSERT INTO administrators (username, password_hash, display_name, role, is_active)
       VALUES ($1, $2, 'School Administrator', 'admin', true)
       ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash, role='admin', is_active = true`,
      [config.adminUsername, passwordHash],
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

if (process.argv[1]?.replaceAll('\\', '/').endsWith('/db/init.ts')) {
  initializeDatabase()
    .then(async () => { console.log('ALCI Connect database initialization completed.'); await pool.end(); })
    .catch(async error => { console.error('Database initialization failed:', error.message); await pool.end(); process.exitCode = 1; });
}
