import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { buildXeroInvoicePayload, serializeXeroInvoicesCsv } from '../../src/integrations/accounting/xero.adapter.js';

describe('Xero Accounting & Order Workflow Integration', () => {
  it('builds Xero ACCREC invoice shape and escapes CSV cells safely', () => {
    const payload = buildXeroInvoicePayload({
      orderNumber: 'DH-2026-00001',
      invoiceNumber: 'INV-2026-00001',
      createdAt: '2026-11-26T12:00:00Z',
      currencyCode: 'INR',
      customerName: '=CMD()',
      customerEmail: 'runner@example.com',
      isPaid: true,
      taxType: 'OUTPUT2',
      items: [
        {
          productName: 'Tyvek Race Bibs',
          divisionSlug: 'race-event-numbers',
          widthMm: 210,
          heightMm: 150,
          materialName: 'DuPont Tyvek 105gsm',
          quantity: 100,
          lineSubtotalNet: 2500,
          lineTaxAmount: 450,
          xeroAccountCode: '202',
        },
      ],
    });

    const csv = serializeXeroInvoicesCsv([payload]);
    expect(csv).toContain("'=CMD()");
    expect(csv).toContain('INV-2026-00001');
    expect(csv).toContain('race-event-numbers');
  });

  it('protects order creation and proof approval routes behind Express auth', async () => {
    const app = buildApp();
    const orderRes = await request(app).post('/api/orders').send({});
    expect(orderRes.status).toBe(401);

    const proofRes = await request(app)
      .post('/api/orders/00000000-0000-0000-0000-000000000001/approve-proof')
      .send({ signature_name: 'Test Customer', approved: true });
    expect(proofRes.status).toBe(401);
  });
});
