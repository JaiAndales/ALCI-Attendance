import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { loginController, logoutController, meController } from '../controllers/auth.controller.js';
import { asyncRoute } from '../utils/async-route.js';

export const authRouter = Router();
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Too many login attempts. Try again in 15 minutes.' } });
authRouter.post('/login', loginLimiter, asyncRoute(loginController));
authRouter.post('/logout', asyncRoute(logoutController));
authRouter.get('/me', asyncRoute(meController));
