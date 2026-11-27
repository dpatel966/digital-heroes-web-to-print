import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/authentication.js';
import { requireRoles } from '../../middleware/authorization.js';
import { usersController } from './users.controller.js';

export async function usersRoutes(app: FastifyInstance): Promise<void> {
  app.get('/me', { preHandler: [authenticate] }, usersController.getMe);
  app.put('/me', { preHandler: [authenticate] }, usersController.updateMe);

  app.get(
    '/admin/users',
    { preHandler: [authenticate, requireRoles('admin')] },
    usersController.listUsers
  );
  app.patch(
    '/admin/users/:id',
    { preHandler: [authenticate, requireRoles('admin')] },
    usersController.adminUpdateUser
  );
}
