import { z } from 'zod';
import type { Request, Response } from 'express';
import { retryFailedSms, smsHistory } from '../services/sms.service.js';

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional();
const historyQuery = z.object({
  from: date,
  to: date,
  search: z.string().trim().max(120).optional(),
  type: z.enum(['TIME_IN', 'TIME_OUT']).optional(),
  status: z.enum(['pending', 'sent', 'failed']).optional(),
});

export async function smsHistoryController(request: Request, response: Response) {
  const query = historyQuery.parse(request.query);
  if (query.from && query.to && query.from > query.to) {
    response.status(400).json({ error: 'The start date must be on or before the end date.' });
    return;
  }
  response.setHeader('Cache-Control', 'no-store');
  response.json(await smsHistory(query));
}

export async function retrySmsController(request: Request, response: Response) {
  const id = z.uuid().safeParse(request.params.id);
  if (!id.success) { response.status(400).json({ error: 'SMS notification ID is invalid.' }); return; }
  if (!await retryFailedSms(id.data)) {
    response.status(409).json({ error: 'This SMS notification is not retryable or is no longer failed.' });
    return;
  }
  response.status(202).json({ ok: true, message: 'SMS retry queued.' });
}
