import { Router } from 'express';
import { asyncHandler } from '../../middleware/async-handler.js';
import { authenticate } from '../../middleware/authentication.js';
import { requireRoles } from '../../middleware/authorization.js';
import { usersController } from './users.controller.js';

export function usersRoutes() {
  const router = Router();
  router.get('/me', authenticate, asyncHandler(usersController.getMe));
  router.put('/me', authenticate, asyncHandler(usersController.updateMe));

  router.get(
    '/admin/users',
    authenticate,
    requireRoles('admin'),
    asyncHandler(usersController.listUsers)
  );
  router.patch(
    '/admin/users/:id',
    authenticate,
    requireRoles('admin'),
    asyncHandler(usersController.adminUpdateUser)
  );
  return router;
}
