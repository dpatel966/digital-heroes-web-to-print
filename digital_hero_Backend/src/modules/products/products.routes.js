import { Router } from 'express';
import { asyncHandler } from '../../middleware/async-handler.js';
import { authenticate } from '../../middleware/authentication.js';
import { requireRoles } from '../../middleware/authorization.js';
import { productsController } from './products.controller.js';

export function productsRoutes() {
  const router = Router();
  router.get('/products', asyncHandler(productsController.listPublic));
  router.get('/products/:slug', asyncHandler(productsController.getBySlug));

  router.get(
    '/admin/products',
    authenticate,
    requireRoles('admin'),
    asyncHandler(productsController.listAdmin)
  );
  router.post(
    '/admin/products',
    authenticate,
    requireRoles('admin'),
    asyncHandler(productsController.create)
  );
  router.put(
    '/admin/products/:id',
    authenticate,
    requireRoles('admin'),
    asyncHandler(productsController.update)
  );
  return router;
}
