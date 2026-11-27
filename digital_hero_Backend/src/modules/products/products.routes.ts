import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/authentication.js';
import { requireRoles } from '../../middleware/authorization.js';
import { productsController } from './products.controller.js';

export async function productsRoutes(app: FastifyInstance): Promise<void> {
  app.get('/products', productsController.listPublic);
  app.get('/products/:slug', productsController.getBySlug);

  app.get(
    '/admin/products',
    { preHandler: [authenticate, requireRoles('admin')] },
    productsController.listAdmin
  );
  app.post(
    '/admin/products',
    { preHandler: [authenticate, requireRoles('admin')] },
    productsController.create
  );
  app.put(
    '/admin/products/:id',
    { preHandler: [authenticate, requireRoles('admin')] },
    productsController.update
  );
}
