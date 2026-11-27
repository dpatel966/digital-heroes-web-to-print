import type { FastifyInstance } from 'fastify';
import { getSupabaseAdmin } from '../../config/supabase.js';
import {
  serializeXeroInvoicesCsv,
  type XeroInvoicePayload,
} from '../../integrations/accounting/xero.adapter.js';
import { authenticate } from '../../middleware/authentication.js';
import { requireRoles } from '../../middleware/authorization.js';

export async function reportsRoutes(app: FastifyInstance): Promise<void> {
  const guard = [authenticate, requireRoles('admin')];

  app.get('/admin/reports', { preHandler: guard }, async (_req, reply) => {
    const supabase = getSupabaseAdmin();
    const [{ data: orders }, { data: items }, { data: divisions }] = await Promise.all([
      supabase.from('orders').select('id, pipeline_status, payment_status, subtotal_net, tax_amount, total_gross, created_at'),
      supabase.from('order_items').select('division_slug, quantity, line_subtotal_net, line_total_gross'),
      supabase.from('divisions').select('slug, name').order('sort_order', { ascending: true }),
    ]);

    const orderList = orders ?? [];
    const paid = orderList.filter((o) => o.payment_status === 'paid');
    const revenueGross = paid.reduce((s, o) => s + Number(o.total_gross), 0);
    const revenueNet = paid.reduce((s, o) => s + Number(o.subtotal_net), 0);
    const taxCollected = paid.reduce((s, o) => s + Number(o.tax_amount), 0);

    const pipelineCounts: Record<string, number> = {
      QUOTE: 0,
      ORDER: 0,
      ARTWORK: 0,
      PROOF: 0,
      PRODUCTION: 0,
      COMPLETED: 0,
    };
    for (const o of orderList) {
      pipelineCounts[o.pipeline_status] = (pipelineCounts[o.pipeline_status] ?? 0) + 1;
    }

    const divMap = new Map<string, { slug: string; name: string; jobs: number; units: number; revenue_gross: number }>();
    for (const d of divisions ?? []) {
      divMap.set(d.slug, { slug: d.slug, name: d.name, jobs: 0, units: 0, revenue_gross: 0 });
    }
    for (const it of items ?? []) {
      const row = divMap.get(it.division_slug) ?? {
        slug: it.division_slug,
        name: it.division_slug,
        jobs: 0,
        units: 0,
        revenue_gross: 0,
      };
      row.jobs += 1;
      row.units += Number(it.quantity);
      row.revenue_gross += Number(it.line_total_gross);
      divMap.set(it.division_slug, row);
    }

    await reply.send({
      success: true,
      data: {
        totals: {
          total_orders: orderList.length,
          paid_orders: paid.length,
          revenue_gross: Number(revenueGross.toFixed(2)),
          revenue_net: Number(revenueNet.toFixed(2)),
          tax_collected: Number(taxCollected.toFixed(2)),
          average_order_value: paid.length ? Number((revenueGross / paid.length).toFixed(2)) : 0,
        },
        pipeline_counts: pipelineCounts,
        division_throughput: Array.from(divMap.values()),
      },
    });
  });

  app.get('/admin/reports/xero-export', { preHandler: guard }, async (_req, reply) => {
    const supabase = getSupabaseAdmin();
    const { data } = await supabase
      .from('orders')
      .select('xero_payload')
      .eq('payment_status', 'paid')
      .order('created_at', { ascending: false });

    const payloads = (data ?? [])
      .map((r) => r.xero_payload as XeroInvoicePayload)
      .filter((p) => p && Array.isArray(p.LineItems) && p.LineItems.length > 0);

    const csv = serializeXeroInvoicesCsv(payloads);
    await reply
      .header('Content-Type', 'text/csv; charset=utf-8')
      .header('Content-Disposition', 'attachment; filename="digital-heroes-xero-invoices.csv"')
      .send(csv);
  });
}
