import { randomUUID } from 'node:crypto';
import { pool } from '../db/pool.js';
import { config } from '../config/env.js';
import { getSmsProvider, SmsProviderError } from './sms.provider.js';
import { buildAttendanceSmsMessage } from '../utils/sms-message.js';

type AttendanceSmsEvent = {
  attendanceRecordId: string;
  studentId: string;
  guardianId: string | null;
  studentName: string;
  recipientPhone: string | null;
  smsEnabled: boolean;
  notificationType: 'TIME_IN' | 'TIME_OUT';
  occurredAt: Date | string;
};

export async function queueAttendanceSms(event: AttendanceSmsEvent) {
  if (!event.guardianId || !event.smsEnabled || !event.recipientPhone) return null;
  const message = buildAttendanceSmsMessage(event);
  const created = await pool.query<{ id: string }>(
    `INSERT INTO sms_history
      (id, student_id, guardian_id, attendance_record_id, notification_type, recipient_phone, message, provider_name, message_status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'pending')
     ON CONFLICT (attendance_record_id, notification_type) WHERE attendance_record_id IS NOT NULL DO NOTHING
     RETURNING id`,
    [randomUUID(), event.studentId, event.guardianId, event.attendanceRecordId, event.notificationType, event.recipientPhone, message, config.smsProvider],
  );
  const id = created.rows[0]?.id;
  if (id) void processSmsAttempt(id).catch(() => { console.error('Could not process the SMS notification.'); });
  return id ?? null;
}

async function processSmsAttempt(id: string) {
  const claimed = await pool.query<{ id: string; recipient_phone: string; message: string }>(
    `UPDATE sms_history SET message_status='sending', attempt_count=attempt_count+1, provider_name=$2,
       error_message=NULL, retry_allowed=false, updated_at=now()
     WHERE id=$1 AND message_status='pending'
     RETURNING id, recipient_phone, message`, [id, config.smsProvider],
  );
  const row = claimed.rows[0];
  if (!row) return;
  try {
    const provider = getSmsProvider();
    const result = await provider.send({ to: row.recipient_phone, body: row.message });
    await pool.query(
      `UPDATE sms_history SET message_status='sent', provider_name=$2, provider_message_id=$3,
         sent_at=now(), error_message=NULL, retry_allowed=false, updated_at=now() WHERE id=$1 AND message_status='sending'`,
      [id, provider.name, result.providerMessageId],
    );
  } catch (error) {
    const safeMessage = error instanceof SmsProviderError ? error.message : 'The SMS provider request failed. Delivery may be uncertain.';
    const retryAllowed = error instanceof SmsProviderError && error.retryAllowed;
    await pool.query(
      `UPDATE sms_history SET message_status='failed', error_message=$2, retry_allowed=$3, updated_at=now()
       WHERE id=$1 AND message_status='sending'`, [id, safeMessage, retryAllowed],
    ).catch(() => { console.error('Could not save the SMS failure status.'); });
  }
}

export async function resumePendingSms() {
  const result = await pool.query<{ id: string }>(
    `SELECT id FROM sms_history WHERE message_status='pending' AND recipient_phone IS NOT NULL AND message IS NOT NULL ORDER BY created_at LIMIT 100`,
  );
  for (const row of result.rows) {
    void processSmsAttempt(row.id).catch(() => { console.error('Could not process the SMS notification.'); });
  }
}

export async function retryFailedSms(id: string) {
  const result = await pool.query<{ id: string }>(
    `UPDATE sms_history SET message_status='pending', error_message=NULL, retry_allowed=false, updated_at=now()
     WHERE id=$1 AND message_status='failed' AND retry_allowed=true RETURNING id`, [id],
  );
  if (!result.rowCount) return false;
  void processSmsAttempt(id).catch(() => { console.error('Could not process the SMS notification.'); });
  return true;
}

export async function smsHistory(filters: { from?: string; to?: string; search?: string; type?: 'TIME_IN' | 'TIME_OUT'; status?: 'pending' | 'sent' | 'failed' }) {
  const values: unknown[] = [];
  const conditions: string[] = [];
  const add = (value: unknown) => { values.push(value); return `$${values.length}`; };
  if (filters.from) conditions.push(`sh.created_at >= (${add(filters.from)}::date::timestamp AT TIME ZONE 'Asia/Manila')`);
  if (filters.to) conditions.push(`sh.created_at < ((${add(filters.to)}::date + interval '1 day')::timestamp AT TIME ZONE 'Asia/Manila')`);
  if (filters.search) { const p = add(`%${filters.search}%`); conditions.push(`(s.student_code ILIKE ${p} OR concat_ws(' ',s.first_name,s.middle_name,s.last_name,s.suffix) ILIKE ${p})`); }
  if (filters.type) conditions.push(`sh.notification_type=${add(filters.type)}`);
  if (filters.status === 'pending') conditions.push(`sh.message_status IN ('pending','queued','sending')`);
  if (filters.status === 'sent') conditions.push(`sh.message_status IN ('sent','delivered')`);
  if (filters.status === 'failed') conditions.push(`sh.message_status='failed'`);
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows, summary] = await Promise.all([
    pool.query(
      `SELECT sh.id, sh.student_id, sh.notification_type, sh.message_status, sh.message,
         sh.created_at, sh.sent_at, sh.error_message, sh.retry_allowed, sh.provider_name, sh.provider_message_id,
         sh.recipient_phone, s.student_code,
         concat_ws(' ',s.first_name,s.middle_name,s.last_name,s.suffix) AS student_name
       FROM sms_history sh LEFT JOIN students s ON s.id=sh.student_id ${where}
       ORDER BY sh.created_at DESC LIMIT 500`, values,
    ),
    pool.query<{ total: string; sent: string; failed: string; pending: string }>(
      `SELECT count(*)::text AS total,
         count(*) FILTER (WHERE message_status IN ('sent','delivered'))::text AS sent,
         count(*) FILTER (WHERE message_status='failed')::text AS failed,
         count(*) FILTER (WHERE message_status IN ('pending','queued','sending'))::text AS pending
       FROM sms_history`,
    ),
  ]);
  return {
    data: rows.rows.map(row => ({ ...row, masked_phone: maskPhone(row.recipient_phone), recipient_phone: undefined })),
    summary: Object.fromEntries(Object.entries(summary.rows[0]).map(([key, value]) => [key, Number(value)])),
  };
}

function maskPhone(value: string | null) {
  if (!value) return null;
  return `${value.slice(0, 4)}••••${value.slice(-3)}`;
}

export async function retryableSmsError(id: string) {
  const result = await pool.query<{ retry_allowed: boolean }>('SELECT retry_allowed FROM sms_history WHERE id=$1 AND message_status=\'failed\'', [id]);
  return result.rows[0]?.retry_allowed ?? null;
}
