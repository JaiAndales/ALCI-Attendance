import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { pool } from '../db/pool.js';

const dummyPasswordHash = await bcrypt.hash(randomBytes(32).toString('hex'), 12);

export async function verifyAccount(username: string, password: string) {
  const result = await pool.query<{ id: string; username: string; password_hash: string; display_name: string; is_active: boolean; role: 'admin' | 'scanner' }>(
    "SELECT id, username, password_hash, display_name, is_active, role FROM administrators WHERE lower(username) = lower($1) LIMIT 1",
    [username],
  );
  const administrator = result.rows[0];
  const passwordMatches = await bcrypt.compare(password, administrator?.password_hash ?? dummyPasswordHash);
  if (!administrator || !administrator.is_active || administrator.role !== 'admin' || !passwordMatches) return null;
  return { id: administrator.id, username: administrator.username, displayName: administrator.display_name, role: administrator.role };
}
