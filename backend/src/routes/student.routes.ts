import { Router } from 'express';
import multer from 'multer';
import { requireAdmin } from '../middleware/auth.js';
import { asyncRoute } from '../utils/async-route.js';
import { createStudentController, getQrController, getStudentController, listStudentsController, regenerateQrController, updateStudentController, updateStudentStatusController } from '../controllers/student.controller.js';
import { uploadProfilePicture } from '../controllers/profile-picture.controller.js';

export const studentRouter = Router();
const profilePictureUpload=multer({storage:multer.memoryStorage(),limits:{fileSize:5*1024*1024,files:1}});
studentRouter.use(requireAdmin);
studentRouter.post('/profile-picture',profilePictureUpload.single('file'),asyncRoute(uploadProfilePicture));
studentRouter.get('/', asyncRoute(listStudentsController));
studentRouter.post('/', asyncRoute(createStudentController));
studentRouter.get('/:id', asyncRoute(getStudentController));
studentRouter.put('/:id', asyncRoute(updateStudentController));
studentRouter.patch('/:id/status', asyncRoute(updateStudentStatusController));
studentRouter.get('/:id/qr', asyncRoute(getQrController));
studentRouter.post('/:id/qr/regenerate', asyncRoute(regenerateQrController));
