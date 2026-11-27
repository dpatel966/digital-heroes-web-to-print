import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/authentication.js';
import { requireRoles } from '../../middleware/authorization.js';
import { divisionsController } from './divisions.controller.js';

export async function divisionsRoutes(app: FastifyInstance): Promise<void> {
  app.get('/divisions', divisionsController.listPublic);
  app.get('/divisions/:slug', divisionsController.getBySlug);
  app.get('/gallery', divisionsController.listGallery);

  app.post(
    '/admin/divisions',
    { preHandler: [authenticate, requireRoles('admin')] },
    divisionsController.create
  );
  app.put(
    '/admin/divisions/:id',
    { preHandler: [authenticate, requireRoles('admin')] },
    divisionsController.update
  );
  app.post(
    '/admin/gallery',
    { preHandler: [authenticate, requireRoles('admin')] },
    divisionsController.createGalleryItem
  );
  app.delete(
    '/admin/gallery/:id',
    { preHandler: [authenticate, requireRoles('admin')] },
    divisionsController.deleteGalleryItem
  );
}
