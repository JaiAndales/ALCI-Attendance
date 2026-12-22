import { Router } from 'express';
import { requireAdmin } from '../middleware/auth.js';
import { attendanceReportController, dashboardStatsController, schoolOptionsController } from '../controllers/dashboard.controller.js';
import { asyncRoute } from '../utils/async-route.js';

export const dashboardRouter = Router();
dashboardRouter.use(requireAdmin);
dashboardRouter.get('/stats', asyncRoute(dashboardStatsController));
dashboardRouter.get('/options', asyncRoute(schoolOptionsController));
dashboardRouter.get('/attendance-report', asyncRoute(attendanceReportController));
