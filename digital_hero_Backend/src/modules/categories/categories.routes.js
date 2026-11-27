import { Router } from 'express';
import { z } from 'zod';
import { getSupabaseAdmin } from '../../config/supabase.js';
import { asyncHandler } from '../../middleware/async-handler.js';
import { authenticate } from '../../middleware/authentication.js';
import { requireRoles } from '../../middleware/authorization.js';
import { parseWithSchema } from '../../middleware/validation.js';
import { AppError } from '../../shared/errors/app-error.js';

const categorySchema = z.object({
  division_id: z.string().uuid(),
  slug: z.string().min(2),
  name: z.string().min(2),
  description: z.string().default(''),
  sort_order: z.number().int().default(0),
  is_active: z.boolean().default(true),
});

export function categoriesRoutes() {
  const router = Router();

  router.get(
    '/categories',
    asyncHandler(async (_req, res) => {
      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase
        .from('categories')
        .select('*, division:divisions(id, slug, name)')
        .order('sort_order', { ascending: true });
      if (error) throw new AppError(500, error.message);
      res.json({ success: true, data: { categories: data ?? [] } });
    })
  );

  router.post(
    '/admin/categories',
    authenticate,
    requireRoles('admin'),
    asyncHandler(async (req, res) => {
      const body = parseWithSchema(categorySchema, req.body);
      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase.from('categories').insert(body).select('*').single();
      if (error) throw new AppError(400, error.message);
      res.status(201).json({ success: true, data: { category: data } });
    })
  );

  router.put(
    '/admin/categories/:id',
    authenticate,
    requireRoles('admin'),
    asyncHandler(async (req, res) => {
      const { id } = req.params;
      const body = parseWithSchema(categorySchema.partial(), req.body);
      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase.from('categories').update(body).eq('id', id).select('*').single();
      if (error || !data) throw new AppError(404, error?.message ?? 'Category not found');
      res.json({ success: true, data: { category: data } });
    })
  );

  return router;
}
