import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { getSupabaseAdmin } from '../../config/supabase.js';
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

export async function materialsRoutes(app: FastifyInstance): Promise<void> {
  app.get('/materials', async (_req, reply) => {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('materials')
      .select('*')
      .order('name', { ascending: true });
    if (error) throw new AppError(500, error.message);
    await reply.send({ success: true, data: { materials: data ?? [] } });
  });

  app.post(
    '/admin/materials',
    { preHandler: [authenticate, requireRoles('admin')] },
    async (req, reply) => {
      const body = parseWithSchema(materialSchema, req.body);
      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase.from('materials').insert(body).select('*').single();
      if (error) throw new AppError(400, error.message);
      await reply.status(201).send({ success: true, data: { material: data } });
    }
  );

  app.put(
    '/admin/materials/:id',
    { preHandler: [authenticate, requireRoles('admin')] },
    async (req, reply) => {
      const { id } = req.params as { id: string };
      const body = parseWithSchema(materialSchema.partial(), req.body);
      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase.from('materials').update(body).eq('id', id).select('*').single();
      if (error || !data) throw new AppError(404, error?.message ?? 'Material not found');
      await reply.send({ success: true, data: { material: data } });
    }
  );
}
