import type { NextFunction, Request, Response } from 'express';
import { pool } from '../db/pool.js';

export type AccountRole = 'admin' | 'scanner';
export function accountFrom(request: Request) {
  return request.session.account ?? (request.session.admin ? { ...request.session.admin, role: 'admin' as const } : undefined);
}

function requireRole(role: AccountRole) {
  return async (request: Request, response: Response, next: NextFunction) => {
    const account = accountFrom(request);
    if (!account) { response.status(401).json({ error: 'Authentication is required.' }); return; }
    try {
      const result = await pool.query<{ role: AccountRole; is_active: boolean }>('SELECT role,is_active FROM administrators WHERE id=$1', [account.id]);
      if (!result.rows[0]?.is_active) { request.session.destroy(() => undefined); response.status(401).json({ error: 'This account is inactive.' }); return; }
      if (result.rows[0].role !== role) { response.status(403).json({ error: 'You do not have permission to access this resource.' }); return; }
      next();
    } catch (error) { next(error); }
  };
}
export const requireAdmin = requireRole('admin');
