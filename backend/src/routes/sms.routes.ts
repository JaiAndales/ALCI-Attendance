import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { requireAdmin } from '../middleware/auth.js';
import { asyncRoute } from '../utils/async-route.js';
import { retrySmsController, smsHistoryController } from '../controllers/sms.controller.js';

export const smsRouter = Router();
smsRouter.use(requireAdmin);
const retryLimiter = rateLimit({ windowMs: 60_000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Too many retry requests. Wait a moment and try again.' } });
smsRouter.get('/', asyncRoute(smsHistoryController));
smsRouter.post('/:id/retry', retryLimiter, asyncRoute(retrySmsController));
