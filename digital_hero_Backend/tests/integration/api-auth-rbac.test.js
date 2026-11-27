import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { requireRoles } from '../../src/middleware/authorization.js';
import { expressErrorHandler } from '../../src/middleware/error-handler.js';

describe('Express Auth, Validation & RBAC Integration', () => {
  it('returns health check publicly with express runtime metadata', async () => {
    const app = buildApp();
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.runtime).toBe('express');
  });

  it('blocks unauthenticated access to customer orders and admin production routes', async () => {
    const app = buildApp();
    const custRes = await request(app).get('/api/orders');
    expect(custRes.status).toBe(401);
    expect(custRes.body.success).toBe(false);
    expect(custRes.body.error.code).toBe('UNAUTHORIZED');

    const adminRes = await request(app).get('/api/admin/orders');
    expect(adminRes.status).toBe(401);

    const adminProductsRes = await request(app).get('/api/admin/products');
    expect(adminProductsRes.status).toBe(401);
  });

  it('returns structured 400 validation errors and 404 unknown route errors', async () => {
    const app = buildApp();
    const badPrice = await request(app)
      .post('/api/pricing/calculate')
      .send({ width_mm: -10, height_mm: 50, material_code: 'vinyl', quantity: 10 });
    expect(badPrice.status).toBe(400);
    expect(badPrice.body.success).toBe(false);
    expect(badPrice.body.error.code).toBe('VALIDATION_ERROR');

    const missingRoute = await request(app).get('/api/nonexistent-endpoint');
    expect(missingRoute.status).toBe(404);
    expect(missingRoute.body.error.code).toBe('NOT_FOUND');
  });

  it('enforces role-based authorization (403 for non-admin, 200 for admin)', async () => {
    const testApp = express();
    testApp.get(
      '/protected',
      (req, _res, next) => {
        const role = req.headers['x-test-role'] === 'admin' ? 'admin' : 'customer';
        req.actor = { id: 'user-1', roles: [role], isActive: true };
        next();
      },
      requireRoles('admin'),
      (_req, res) => {
        res.json({ success: true, data: { allowed: true } });
      }
    );
    testApp.use(expressErrorHandler);

    const customerAttempt = await request(testApp).get('/protected').set('x-test-role', 'customer');
    expect(customerAttempt.status).toBe(403);
    expect(customerAttempt.body.error.code).toBe('FORBIDDEN');

    const adminAttempt = await request(testApp).get('/protected').set('x-test-role', 'admin');
    expect(adminAttempt.status).toBe(200);
    expect(adminAttempt.body.success).toBe(true);
  });
});
