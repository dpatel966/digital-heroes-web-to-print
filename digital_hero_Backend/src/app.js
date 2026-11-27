import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env, validateStartupEnv } from './config/env.js';
import { expressErrorHandler } from './middleware/error-handler.js';
import { createRateLimiter } from './middleware/rate-limit.js';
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

export function buildApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  // CORS: allow origins listed in FRONTEND_URL (comma-separated) plus any
  // *.vercel.app subdomain so preview deployments work automatically.
  const allowedOrigins = env.frontendUrl
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin(origin, callback) {
        // Allow requests with no origin (mobile apps, curl, Postman).
        if (!origin) return callback(null, true);
        // Allow any explicitly listed origin.
        if (allowedOrigins.includes(origin)) return callback(null, true);
        // Allow any *.vercel.app subdomain (preview + production deployments).
        if (/^https:\/\/[a-zA-Z0-9-]+(\.vercel\.app)$/.test(origin)) {
          return callback(null, true);
        }
        callback(new Error(`CORS: origin ${origin} not allowed`));
      },
      credentials: true,
    })
  );
  app.use(createRateLimiter());
  app.use(
    express.json({
      limit: '10mb',
      verify: (req, _res, buf) => {
        req.rawBody = buf;
      },
    })
  );

  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      data: {
        service: 'digital-hero-backend',
        runtime: 'express',
        supabaseConfigured: Boolean(env.supabaseUrl && env.supabaseServiceRoleKey),
        paymentMode: env.stripeSecretKey ? 'stripe' : 'dev_mock',
        emailMode: env.smtpHost ? 'smtp' : 'dev_console',
      },
    });
  });

  const api = express.Router();
  api.use('/auth', authRoutes());
  api.use(usersRoutes());
  api.use(divisionsRoutes());
  api.use(categoriesRoutes());
  api.use(materialsRoutes());
  api.use(productsRoutes());
  api.use(templatesRoutes());
  api.use(pricingRoutes());
  api.use(designsRoutes());
  api.use(uploadsRoutes());
  api.use(csvMergeRoutes());
  api.use(ordersRoutes());
  api.use(paymentsRoutes());
  api.use(proofsRoutes());
  api.use(productionRoutes());
  api.use(invoicesRoutes());
  api.use(notificationsRoutes());
  api.use(reportsRoutes());
  api.use(settingsRoutes());

  app.use('/api', api);

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found',
      },
    });
  });

  app.use(expressErrorHandler);

  return app;
}

// Native Vercel Express entrypoint: validate startup env once and export
// the configured Express application as default without calling app.listen().
validateStartupEnv();
const app = buildApp();

export default app;
