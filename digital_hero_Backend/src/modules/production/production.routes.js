import { Router } from 'express';
import { z } from 'zod';
import { getSupabaseAdmin } from '../../config/supabase.js';
import { asyncHandler } from '../../middleware/async-handler.js';
import { authenticate } from '../../middleware/authentication.js';
import { requireRoles } from '../../middleware/authorization.js';
import { parseWithSchema } from '../../middleware/validation.js';
import { PIPELINE_STAGES } from '../../shared/constants/pipeline.js';
import { productionService } from './production.service.js';

export function productionRoutes() {
  const router = Router();
  const guard = [authenticate, requireRoles('admin')];

  router.get(
    '/admin/orders',
    ...guard,
    asyncHandler(async (req, res) => {
      const query = req.query;
      const orders = await productionService.listAdminOrders({
        status: query.status,
        division: query.division,
        q: query.q,
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        archived: query.archived,
      });
      res.json({ success: true, data: { orders } });
    })
  );

  router.get(
    '/admin/orders/:id',
    ...guard,
    asyncHandler(async (req, res) => {
      const { id } = req.params;
      const detail = await productionService.getAdminOrderDetail(id);
      res.json({ success: true, data: detail });
    })
  );

  router.patch(
    '/admin/orders/:id/status',
    ...guard,
    asyncHandler(async (req, res) => {
      const { id } = req.params;
      const body = parseWithSchema(
        z.object({
          pipeline_status: z.enum(PIPELINE_STAGES),
          note: z.string().max(500).optional(),
          internal_notes: z.string().max(2000).optional(),
        }),
        req.body
      );
      const order = await productionService.transitionPipelineStatus(
        id,
        body.pipeline_status,
        req.actor,
        body.note,
        body.internal_notes
      );
      res.json({ success: true, data: { order } });
    })
  );

  router.patch(
    '/admin/orders/:id/archive',
    ...guard,
    asyncHandler(async (req, res) => {
      const { id } = req.params;
      const body = parseWithSchema(z.object({ is_archived: z.boolean() }), req.body);
      const supabase = getSupabaseAdmin();
      const { data: order } = await supabase
        .from('orders')
        .update({ is_archived: body.is_archived })
        .eq('id', id)
        .select('*')
        .single();
      res.json({ success: true, data: { order } });
    })
  );

  router.get(
    '/admin/orders/:id/production-files',
    ...guard,
    asyncHandler(async (req, res) => {
      const { id } = req.params;
      const bundle = await productionService.getGatedProductionDownloads(id);
      res.json({ success: true, data: bundle });
    })
  );

  router.get(
    '/admin/production-queue',
    ...guard,
    asyncHandler(async (_req, res) => {
      const supabase = getSupabaseAdmin();
      const { data } = await supabase
        .from('production_jobs')
        .select('*, order:orders(order_number, pipeline_status, payment_status), order_item:order_items(product_name_snapshot, division_slug, quantity), active_proof:proofs(version_label, status)')
        .order('created_at', { ascending: false });
      res.json({ success: true, data: { jobs: data ?? [] } });
    })
  );

  return router;
}
