import { z } from 'zod';
import type { Request, Response } from 'express';
import { pool } from '../db/pool.js';

export async function getSchoolSettings(_request: Request, response: Response) {
  const result=await pool.query('SELECT school_name,campus_location,updated_at FROM school_settings WHERE singleton=true');
  response.json(result.rows[0]??{school_name:'Asian Learning Center Inc.',campus_location:''});
}

export async function updateSchoolSettings(request: Request, response: Response) {
  const input=z.object({schoolName:z.string().trim().min(2).max(160),campusLocation:z.string().trim().max(240)}).parse(request.body);
  const result=await pool.query(
    `INSERT INTO school_settings(singleton,school_name,campus_location) VALUES(true,$1,$2)
     ON CONFLICT(singleton) DO UPDATE SET school_name=EXCLUDED.school_name,campus_location=EXCLUDED.campus_location
     RETURNING school_name,campus_location,updated_at`,[input.schoolName,input.campusLocation]);
  response.json(result.rows[0]);
}
