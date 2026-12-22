import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { requireAdmin } from '../middleware/auth.js';
import { asyncRoute } from '../utils/async-route.js';
import {
  attendanceRecordsController, attendanceStatsController, scanAttendanceController,
  studentAttendanceHistoryController, todayAttendanceController,
} from '../controllers/attendance.controller.js';

export const attendanceRouter = Router();
const scanLimiter = rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'The scanner is temporarily busy. Please wait a moment and try again.' } });
attendanceRouter.post('/scan', scanLimiter, asyncRoute(scanAttendanceController));
attendanceRouter.get('/today', requireAdmin, asyncRoute(todayAttendanceController));
attendanceRouter.get('/records', requireAdmin, asyncRoute(attendanceRecordsController));
attendanceRouter.get('/stats', requireAdmin, asyncRoute(attendanceStatsController));
attendanceRouter.get('/student/:id', requireAdmin, asyncRoute(studentAttendanceHistoryController));
