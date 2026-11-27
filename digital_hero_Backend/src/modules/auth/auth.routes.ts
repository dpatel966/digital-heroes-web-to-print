import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/authentication.js';
import { authController } from './auth.controller.js';

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.get('/session', { preHandler: [authenticate] }, authController.getSession);
  app.post('/verify', { preHandler: [authenticate] }, authController.verifyToken);
}
