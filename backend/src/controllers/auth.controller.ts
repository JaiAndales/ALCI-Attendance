import { z } from 'zod';
import type { Request, Response } from 'express';
import { verifyAccount } from '../services/auth.service.js';
import { config } from '../config/env.js';
import { pool } from '../db/pool.js';

const loginSchema = z.object({
  username: z.string().trim().min(3).max(80),
  password: z.string().min(1).max(256),
});

export async function loginController(request: Request, response: Response) {
  const input = loginSchema.parse(request.body);
  const account = await verifyAccount(input.username, input.password);
  if (!account) {
    response.status(401).json({ error: 'The username or password is incorrect.' });
    return;
  }
  await new Promise<void>((resolve, reject) => request.session.regenerate(error => error ? reject(error) : resolve()));
  request.session.account = account;
  response.status(200).json({ account, administrator: account });
}

export async function logoutController(request: Request, response: Response) {
  if (request.session) await new Promise<void>((resolve, reject) => request.session.destroy(error => error ? reject(error) : resolve()));
  response.clearCookie('alci.sid', { httpOnly: true, sameSite: 'lax', secure: config.isProduction, path: '/' });
  response.status(200).json({ ok: true });
}

export async function meController(request: Request, response: Response) {
  const account=request.session.account ?? (request.session.admin ? { ...request.session.admin, role: 'admin' as const } : undefined);
  if (!account) return response.status(401).json({ error: 'Authentication is required.' });
  const result=await pool.query<{role:'admin'|'scanner';is_active:boolean;display_name:string}>('SELECT role,is_active,display_name FROM administrators WHERE id=$1',[account.id]);
  const current=result.rows[0];
  if(!current?.is_active){await new Promise<void>(resolve=>request.session.destroy(()=>resolve()));return response.status(401).json({error:'This account is inactive.'});}
  const activeAccount={...account,role:current.role,displayName:current.display_name};
  request.session.account=activeAccount;
  response.json({ account:activeAccount });
}
