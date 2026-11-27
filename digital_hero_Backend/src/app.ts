import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import Fastify from 'fastify';
import { env } from './config/env.js';
import { fastifyErrorHandler } from './middleware/error-handler.js';
import { registerRateLimit } from './middleware/rate-limit.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { categoriesRoutes } from './modules/categories/categories.routes.js';
import { csvMergeRoutes } from './modules/csv-merge/csv-merge.routes.js';
import { designsRoutes } from './modules/designs/designs.routes.js';
import { divisionsRoutes } from './modules/divisions/divisions.routes.js';
import { invoicesRoutes } from './modules/invoices/invoices.service.js';
import { materialsRoutes } from './modules/materials/materials.routes.js';
import { notificationsRoutes } from './modules/notifications/notifications.routes.js';
import { ordersRoutes } from './modules/orders/orders.routes.js';
import { paymentsRoutes } from './modules/payments/payments.routes.js';
import { pricingRoutes } from './modules/pricing/pricing.routes.js';
import { productionRoutes } from './modules/production/production.routes.js';
import { productsRoutes } from './modules/products/products.routes.js';
import { proofsRoutes } from './modules/proofs/proofs.routes.js';
import { reportsRoutes } from './modules/reports/reports.routes.js';
import { settingsRoutes } from './modules/settings/settings.routes.js';
import { templatesRoutes } from './modules/templates/templates.routes.js';
import { uploadsRoutes } from './modules/uploads/uploads.routes.js';
import { usersRoutes } from './modules/users/users.routes.js';

export async function buildApp() {
  const app = Fastify({ logger: env.nodeEnv !== 'test' });

  await app.register(helmet);
  await app.register(cors, {
    origin: env.frontendUrl.split(',').map((o) => o.trim()),
    credentials: true,
  });
  await app.register(multipart, { limits: { fileSize: 50 * 1024 * 1024 } });
  await registerRateLimit(app);

  app.setErrorHandler(fastifyErrorHandler);

  app.get('/api/health', async () => ({
    success: true,
    data: {
      service: 'digital-hero-backend',
      runtime: 'fastify',
      supabaseConfigured: Boolean(env.supabaseUrl && env.supabaseServiceRoleKey),
      paymentMode: env.stripeSecretKey ? 'stripe' : 'dev_mock',
      emailMode: env.smtpHost ? 'smtp' : 'dev_console',
    },
  }));

  await app.register(
    async (api) => {
      await api.register(authRoutes, { prefix: '/auth' });
      await api.register(usersRoutes);
      await api.register(divisionsRoutes);
      await api.register(categoriesRoutes);
      await api.register(materialsRoutes);
      await api.register(productsRoutes);
      await api.register(templatesRoutes);
      await api.register(pricingRoutes);
      await api.register(designsRoutes);
      await api.register(uploadsRoutes);
      await api.register(csvMergeRoutes);
      await api.register(ordersRoutes);
      await api.register(paymentsRoutes);
      await api.register(proofsRoutes);
      await api.register(productionRoutes);
      await api.register(invoicesRoutes);
      await api.register(notificationsRoutes);
      await api.register(reportsRoutes);
      await api.register(settingsRoutes);
    },
    { prefix: '/api' }
  );

  return app;
}
