import dotenv from 'dotenv';
import { z } from 'zod';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(here, '../../../.env') });
dotenv.config({ path: resolve(here, '../../.env') });

const environmentSchema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  ADMIN_USERNAME: z.string().trim().min(3).max(80),
  ADMIN_PASSWORD: z.string().min(12, 'ADMIN_PASSWORD must be at least 12 characters').max(256),
  SESSION_SECRET: z.string().min(32, 'SESSION_SECRET must be at least 32 characters'),
  QR_TOKEN_SECRET: z.string().min(32, 'QR_TOKEN_SECRET must be at least 32 characters'),
  FRONTEND_ORIGIN: z.string().url().default('http://localhost:3000'),
  PORT: z.coerce.number().int().positive().max(65535).default(4000),
  CURRENT_SCHOOL_YEAR: z.string().regex(/^\d{4}-\d{4}$/).default(`${new Date().getFullYear()}-${new Date().getFullYear() + 1}`),
  SMS_PROVIDER: z.enum(['disabled', 'mock', 'twilio']).default('disabled'),
  SMS_ACCOUNT_SID: z.string().trim().optional(),
  SMS_AUTH_TOKEN: z.string().trim().optional(),
  SMS_FROM_NUMBER: z.string().trim().optional(),
}).superRefine((value, context) => {
  if (value.SMS_PROVIDER === 'twilio') {
    if (!value.SMS_ACCOUNT_SID) context.addIssue({ code: 'custom', path: ['SMS_ACCOUNT_SID'], message: 'Required when SMS_PROVIDER=twilio.' });
    if (!value.SMS_AUTH_TOKEN) context.addIssue({ code: 'custom', path: ['SMS_AUTH_TOKEN'], message: 'Required when SMS_PROVIDER=twilio.' });
    if (!value.SMS_FROM_NUMBER) context.addIssue({ code: 'custom', path: ['SMS_FROM_NUMBER'], message: 'Required when SMS_PROVIDER=twilio.' });
  }
});

const parsed = environmentSchema.safeParse(process.env);
if (!parsed.success) {
  const missing = parsed.error.issues.map(issue => issue.path.join('.')).join(', ');
  throw new Error(`Backend environment configuration is invalid: ${missing}. Configure these values in .env or the process environment.`);
}

export const config = {
  databaseUrl: parsed.data.DATABASE_URL,
  adminUsername: parsed.data.ADMIN_USERNAME.toLowerCase(),
  adminPassword: parsed.data.ADMIN_PASSWORD,
  sessionSecret: parsed.data.SESSION_SECRET,
  qrTokenSecret: parsed.data.QR_TOKEN_SECRET,
  frontendOrigin: parsed.data.FRONTEND_ORIGIN,
  port: parsed.data.PORT,
  currentSchoolYear: parsed.data.CURRENT_SCHOOL_YEAR,
  isProduction: process.env.NODE_ENV === 'production',
  smsProvider: parsed.data.SMS_PROVIDER,
  smsAccountSid: parsed.data.SMS_ACCOUNT_SID,
  smsAuthToken: parsed.data.SMS_AUTH_TOKEN,
  smsFromNumber: parsed.data.SMS_FROM_NUMBER,
};
