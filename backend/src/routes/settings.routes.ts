import { Router } from 'express';
import { requireAdmin } from '../middleware/auth.js';
import { getSchoolSettings, updateSchoolSettings } from '../controllers/settings.controller.js';
import { asyncRoute } from '../utils/async-route.js';

export const settingsRouter=Router();
settingsRouter.use(requireAdmin);
settingsRouter.get('/school',asyncRoute(getSchoolSettings));
settingsRouter.put('/school',asyncRoute(updateSchoolSettings));
