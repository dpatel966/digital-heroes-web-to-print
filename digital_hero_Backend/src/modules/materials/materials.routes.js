import { Router } from 'express';
import { z } from 'zod';
import { getSupabaseAdmin } from '../../config/supabase.js';
import { asyncHandler } from '../../middleware/async-handler.js';
import { authenticate } from '../../middleware/authentication.js';
import { requireRoles } from '../../middleware/authorization.js';
import { parseWithSchema } from '../../middleware/validation.js';
import { AppError } from '../../shared/errors/app-error.js';

const materialSchema = z.object({
  code: z.string().min(2),
  name: z.string().min(2),
  category_tag: z.string().default('general'),
  thickness_mm: z.number().positive().nullable().optional(),
  price_multiplier: z.number().positive().default(1),
  is_active: z.boolean().default(true),
});

export function materialsRoutes() {
  const router = Router();

  router.get(
    '/materials',
    asyncHandler(async (_req, res) => {
      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase
        .from('materials')
        .select('*')
        .order('name', { ascending: true });
      if (error) throw new AppError(500, error.message);
      res.json({ success: true, data: { materials: data ?? [] } });
    })
  );

  router.post(
    '/admin/materials',
    authenticate,
    requireRoles('admin'),
    asyncHandler(async (req, res) => {
      const body = parseWithSchema(materialSchema, req.body);
      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase.from('materials').insert(body).select('*').single();
      if (error) throw new AppError(400, error.message);
      res.status(201).json({ success: true, data: { material: data } });
    })
  );

  router.put(
    '/admin/materials/:id',
    authenticate,
    requireRoles('admin'),
    asyncHandler(async (req, res) => {
      const { id } = req.params;
      const body = parseWithSchema(materialSchema.partial(), req.body);
      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase.from('materials').update(body).eq('id', id).select('*').single();
      if (error || !data) throw new AppError(404, error?.message ?? 'Material not found');
      res.json({ success: true, data: { material: data } });
    })
  );

  return router;
}
