import { Router } from 'express';
import { asyncHandler } from '../../middleware/async-handler.js';
import { authenticate } from '../../middleware/authentication.js';
import { requireRoles } from '../../middleware/authorization.js';
import { divisionsController } from './divisions.controller.js';

export function divisionsRoutes() {
  const router = Router();
  router.get('/divisions', asyncHandler(divisionsController.listPublic));
  router.get('/divisions/:slug', asyncHandler(divisionsController.getBySlug));
  router.get('/gallery', asyncHandler(divisionsController.listGallery));

  router.post(
    '/admin/divisions',
    authenticate,
    requireRoles('admin'),
    asyncHandler(divisionsController.create)
  );
  router.put(
    '/admin/divisions/:id',
    authenticate,
    requireRoles('admin'),
    asyncHandler(divisionsController.update)
  );
  router.post(
    '/admin/gallery',
    authenticate,
    requireRoles('admin'),
    asyncHandler(divisionsController.createGalleryItem)
  );
  router.delete(
    '/admin/gallery/:id',
    authenticate,
    requireRoles('admin'),
    asyncHandler(divisionsController.deleteGalleryItem)
  );
  return router;
}
