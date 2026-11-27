import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { getSupabaseAdmin } from '../../config/supabase.js';
import { authenticate } from '../../middleware/authentication.js';
import { requireRoles } from '../../middleware/authorization.js';
import { parseWithSchema } from '../../middleware/validation.js';
import { PIPELINE_STAGES } from '../../shared/constants/pipeline.js';
import { productionService } from './production.service.js';

export async function productionRoutes(app: FastifyInstance): Promise<void> {
  const guard = [authenticate, requireRoles('admin')];

  app.get('/admin/orders', { preHandler: guard }, async (req, reply) => {
    const query = req.query as Record<string, string | undefined>;
    const orders = await productionService.listAdminOrders({
      status: query.status,
      division: query.division,
      q: query.q,
      dateFrom: query.dateFrom,
      dateTo: query.dateTo,
      archived: query.archived,
    });
    await reply.send({ success: true, data: { orders } });
  });

  app.get('/admin/orders/:id', { preHandler: guard }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const detail = await productionService.getAdminOrderDetail(id);
    await reply.send({ success: true, data: detail });
  });

  app.patch('/admin/orders/:id/status', { preHandler: guard }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const body = parseWithSchema(
      z.object({
        pipeline_status: z.enum(PIPELINE_STAGES as [string, ...string[]]),
        note: z.string().max(500).optional(),
        internal_notes: z.string().max(2000).optional(),
      }),
      req.body
    );
    const order = await productionService.transitionPipelineStatus(
      id,
      body.pipeline_status as never,
      req.actor!,
      body.note,
      body.internal_notes
    );
    await reply.send({ success: true, data: { order } });
  });

  app.patch('/admin/orders/:id/archive', { preHandler: guard }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const body = parseWithSchema(z.object({ is_archived: z.boolean() }), req.body);
    const supabase = getSupabaseAdmin();
    const { data: order } = await supabase
      .from('orders')
      .update({ is_archived: body.is_archived })
      .eq('id', id)
      .select('*')
      .single();
    await reply.send({ success: true, data: { order } });
  });

  app.get('/admin/orders/:id/production-files', { preHandler: guard }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const bundle = await productionService.getGatedProductionDownloads(id);
    await reply.send({ success: true, data: bundle });
  });

  app.get('/admin/production-queue', { preHandler: guard }, async (_req, reply) => {
    const supabase = getSupabaseAdmin();
    const { data } = await supabase
      .from('production_jobs')
      .select('*, order:orders(order_number, pipeline_status, payment_status), order_item:order_items(product_name_snapshot, division_slug, quantity), active_proof:proofs(version_label, status)')
      .order('created_at', { ascending: false });
    await reply.send({ success: true, data: { jobs: data ?? [] } });
  });
}
