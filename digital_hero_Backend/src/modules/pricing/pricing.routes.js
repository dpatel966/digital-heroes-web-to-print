import { Router } from 'express';
import { z } from 'zod';
import { getSupabaseAdmin } from '../../config/supabase.js';
import { asyncHandler } from '../../middleware/async-handler.js';
import { authenticate, optionalAuthenticate } from '../../middleware/authentication.js';
import { requireRoles } from '../../middleware/authorization.js';
import { parseWithSchema } from '../../middleware/validation.js';
import { AppError } from '../../shared/errors/app-error.js';
import { pricingService } from './pricing.service.js';

const calcSchema = z.object({
  product_id: z.string().uuid().optional(),
  product_slug: z.string().min(1).optional(),
  width_mm: z.number().positive(),
  height_mm: z.number().positive(),
  orientation: z.enum(['landscape', 'portrait', 'square']).optional(),
  material_code: z.string().min(1),
  finish_code: z.string().optional(),
  quantity: z.number().int().positive(),
});

const adminPricingSchema = z.object({
  base_setup_fee: z.number().nonnegative(),
  base_rate_per_sq_cm: z.number().nonnegative(),
  min_unit_price: z.number().nonnegative(),
  volume_discounts: z
    .array(z.object({ min_quantity: z.number().int().positive(), discount_percent: z.number().min(0).max(90) }))
    .optional(),
});

export function pricingRoutes() {
  const router = Router();

  router.post(
    '/pricing/calculate',
    optionalAuthenticate,
    asyncHandler(async (req, res) => {
      const body = parseWithSchema(calcSchema, req.body);
      if (!body.product_id && !body.product_slug) {
        throw new AppError(400, 'Either product_id or product_slug is required');
      }
      const { breakdown } = await pricingService.calculateAuthoritative(
        { product_id: body.product_id, product_slug: body.product_slug },
        {
          width_mm: body.width_mm,
          height_mm: body.height_mm,
          orientation: body.orientation,
          material_code: body.material_code,
          finish_code: body.finish_code,
          quantity: body.quantity,
        },
        req.actor?.id,
        true
      );
      res.json({ success: true, data: { breakdown } });
    })
  );

  router.put(
    '/admin/pricing/:productId',
    authenticate,
    requireRoles('admin'),
    asyncHandler(async (req, res) => {
      const { productId } = req.params;
      const body = parseWithSchema(adminPricingSchema, req.body);
      const supabase = getSupabaseAdmin();

      const { error } = await supabase
        .from('pricing_rules')
        .update({
          base_setup_fee: body.base_setup_fee,
          base_rate_per_sq_cm: body.base_rate_per_sq_cm,
          min_unit_price: body.min_unit_price,
        })
        .eq('product_id', productId);

      if (error) throw new AppError(400, error.message);

      if (body.volume_discounts) {
        await supabase.from('volume_discounts').delete().eq('product_id', productId);
        if (body.volume_discounts.length > 0) {
          await supabase.from('volume_discounts').insert(
            body.volume_discounts.map((v) => ({
              product_id: productId,
              min_quantity: v.min_quantity,
              discount_percent: v.discount_percent,
            }))
          );
        }
      }

      res.json({ success: true, data: { updated: true } });
    })
  );

  return router;
}
