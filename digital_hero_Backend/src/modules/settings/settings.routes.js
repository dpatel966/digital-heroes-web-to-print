import { Router } from 'express';
import { z } from 'zod';
import { getSupabaseAdmin } from '../../config/supabase.js';
import { asyncHandler } from '../../middleware/async-handler.js';
import { authenticate } from '../../middleware/authentication.js';
import { requireRoles } from '../../middleware/authorization.js';
import { parseWithSchema } from '../../middleware/validation.js';
import { AppError } from '../../shared/errors/app-error.js';

const settingsSchema = z.object({
  business_name: z.string().min(2).optional(),
  support_email: z.string().email().optional(),
  currency_code: z.string().min(3).max(3).optional(),
  currency_symbol: z.string().min(1).max(5).optional(),
  default_tax_code: z.string().min(2).optional(),
  tax_rate_percent: z.number().min(0).max(50).optional(),
  tax_label: z.string().min(1).max(20).optional(),
});

export function settingsRoutes() {
  const router = Router();

  router.get(
    '/settings',
    asyncHandler(async (_req, res) => {
      const supabase = getSupabaseAdmin();
      const [{ data: store, error }, { data: taxes }] = await Promise.all([
        supabase.from('store_settings').select('*').eq('id', 1).single(),
        supabase.from('tax_settings').select('*').eq('is_active', true),
      ]);
      if (error) throw new AppError(500, error.message);
      const activeTax = (taxes ?? []).find((t) => t.tax_code === store.default_tax_code) ?? taxes?.[0];
      res.json({
        success: true,
        data: {
          store,
          active_tax: activeTax ?? { tax_code: 'IN_GST_18', tax_label: 'GST', rate_percent: 18, inclusive_display: true },
          tax_options: taxes ?? [],
        },
      });
    })
  );

  router.put(
    '/admin/settings',
    authenticate,
    requireRoles('admin'),
    asyncHandler(async (req, res) => {
      const body = parseWithSchema(settingsSchema, req.body);
      const supabase = getSupabaseAdmin();

      const { tax_rate_percent, tax_label, ...storePatch } = body;
      if (Object.keys(storePatch).length > 0) {
        const { error } = await supabase.from('store_settings').update(storePatch).eq('id', 1);
        if (error) throw new AppError(400, error.message);
      }

      if (tax_rate_percent !== undefined || tax_label !== undefined) {
        const { data: store } = await supabase.from('store_settings').select('default_tax_code').eq('id', 1).single();
        if (store?.default_tax_code) {
          await supabase
            .from('tax_settings')
            .update({
              ...(tax_rate_percent !== undefined ? { rate_percent: tax_rate_percent } : {}),
              ...(tax_label !== undefined ? { tax_label } : {}),
            })
            .eq('tax_code', store.default_tax_code);
        }
      }

      const { data: updated } = await supabase.from('store_settings').select('*').eq('id', 1).single();
      res.json({ success: true, data: { store: updated } });
    })
  );

  return router;
}
