import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { getSupabaseAdmin } from '../../config/supabase.js';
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

export async function categoriesRoutes(app: FastifyInstance): Promise<void> {
  app.get('/categories', async (_req, reply) => {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('categories')
      .select('*, division:divisions(id, slug, name)')
      .order('sort_order', { ascending: true });
    if (error) throw new AppError(500, error.message);
    await reply.send({ success: true, data: { categories: data ?? [] } });
  });

  app.post(
    '/admin/categories',
    { preHandler: [authenticate, requireRoles('admin')] },
    async (req, reply) => {
      const body = parseWithSchema(categorySchema, req.body);
      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase.from('categories').insert(body).select('*').single();
      if (error) throw new AppError(400, error.message);
      await reply.status(201).send({ success: true, data: { category: data } });
    }
  );

  app.put(
    '/admin/categories/:id',
    { preHandler: [authenticate, requireRoles('admin')] },
    async (req, reply) => {
      const { id } = req.params as { id: string };
      const body = parseWithSchema(categorySchema.partial(), req.body);
      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase.from('categories').update(body).eq('id', id).select('*').single();
      if (error || !data) throw new AppError(404, error?.message ?? 'Category not found');
      await reply.send({ success: true, data: { category: data } });
    }
  );
}
