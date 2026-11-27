import { describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';

describe('Fastify Auth & RBAC Integration', () => {
  it('returns health check publicly without authentication', async () => {
    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/health' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data.runtime).toBe('fastify');
    await app.close();
  });

  it('blocks unauthenticated access to customer orders and admin production files', async () => {
    const app = await buildApp();
    const custRes = await app.inject({ method: 'GET', url: '/api/orders' });
    expect(custRes.statusCode).toBe(401);

    const adminRes = await app.inject({ method: 'GET', url: '/api/admin/orders' });
    expect(adminRes.statusCode).toBe(401);
    await app.close();
  });
});
