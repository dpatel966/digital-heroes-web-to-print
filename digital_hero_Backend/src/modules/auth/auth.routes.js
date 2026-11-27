import { Router } from 'express';
import { asyncHandler } from '../../middleware/async-handler.js';
import { authenticate } from '../../middleware/authentication.js';
import { authController } from './auth.controller.js';

export function authRoutes() {
  const router = Router();
  router.get('/session', authenticate, asyncHandler(authController.getSession));
  router.post('/verify', authenticate, asyncHandler(authController.verifyToken));
  return router;
}
