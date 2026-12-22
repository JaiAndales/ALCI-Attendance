import { Router } from 'express';
import multer from 'multer';
import { requireAdmin } from '../middleware/auth.js';
import { asyncRoute } from '../utils/async-route.js';
import { importStudentsController, importTemplateController } from '../controllers/import.controller.js';

export const importRouter = Router();
importRouter.use(requireAdmin);
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 1 } });
importRouter.get('/template', asyncRoute(importTemplateController));
importRouter.post('/students', upload.single('file'), asyncRoute(importStudentsController));
