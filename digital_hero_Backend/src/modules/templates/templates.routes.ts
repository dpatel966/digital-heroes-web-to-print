import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { getSupabaseAdmin } from '../../config/supabase.js';
import { authenticate } from '../../middleware/authentication.js';
import { requireRoles } from '../../middleware/authorization.js';
import { parseWithSchema } from '../../middleware/validation.js';
import { AppError } from '../../shared/errors/app-error.js';

const placeholderSchema = z.object({
  placeholder_key: z.string().min(1),
  label: z.string().min(1),
  x_mm: z.number(),
  y_mm: z.number(),
  width_mm: z.number().positive(),
  height_mm: z.number().positive(),
  min_font_size: z.number().positive().default(8),
  max_font_size: z.number().positive().default(32),
  shrink_to_fit: z.boolean().default(true),
  min_tracking: z.number().default(-1.5),
  max_tracking: z.number().default(2),
  text_align: z.enum(['left', 'center', 'right']).default('center'),
  font_family: z.string().default('Space Grotesk'),
  color_hex: z.string().default('#111318'),
  is_required: z.boolean().default(false),
  sort_order: z.number().int().default(0),
});

const templateSchema = z.object({
  product_id: z.string().uuid(),
  slug: z.string().min(2),
  name: z.string().min(2),
  description: z.string().default(''),
  thumbnail_url: z.string().default('/images/templates/label-brand.svg'),
  print_zones: z.record(z.unknown()),
  csv_schema: z.array(z.string()).default([]),
  is_active: z.boolean().default(true),
  placeholders: z.array(placeholderSchema).default([]),
});

export async function templatesRoutes(app: FastifyInstance): Promise<void> {
  app.get('/templates', async (req, reply) => {
    const { product_id } = req.query as { product_id?: string };
    const supabase = getSupabaseAdmin();
    let query = supabase
      .from('templates')
      .select('*, product:products(id, slug, name), placeholders:template_placeholders(*)')
      .eq('is_active', true);
    if (product_id) query = query.eq('product_id', product_id);

    const { data, error } = await query.order('name', { ascending: true });
    if (error) throw new AppError(500, error.message);
    await reply.send({ success: true, data: { templates: data ?? [] } });
  });

  app.post(
    '/admin/templates',
    { preHandler: [authenticate, requireRoles('admin')] },
    async (req, reply) => {
      const body = parseWithSchema(templateSchema, req.body);
      const { placeholders, ...tplData } = body;
      const supabase = getSupabaseAdmin();

      const { data: tpl, error } = await supabase.from('templates').insert(tplData).select('*').single();
      if (error || !tpl) throw new AppError(400, error?.message ?? 'Failed to create template');

      if (placeholders.length > 0) {
        await supabase
          .from('template_placeholders')
          .insert(placeholders.map((p) => ({ ...p, template_id: tpl.id })));
      }
      await reply.status(201).send({ success: true, data: { template: tpl } });
    }
  );

  app.put(
    '/admin/templates/:id',
    { preHandler: [authenticate, requireRoles('admin')] },
    async (req, reply) => {
      const { id } = req.params as { id: string };
      const body = parseWithSchema(templateSchema.partial(), req.body);
      const { placeholders, ...tplData } = body;
      const supabase = getSupabaseAdmin();

      if (Object.keys(tplData).length > 0) {
        const { error } = await supabase.from('templates').update(tplData).eq('id', id);
        if (error) throw new AppError(400, error.message);
      }

      if (placeholders) {
        await supabase.from('template_placeholders').delete().eq('template_id', id);
        if (placeholders.length > 0) {
          await supabase
            .from('template_placeholders')
            .insert(placeholders.map((p) => ({ ...p, template_id: id })));
        }
      }

      const { data: updated } = await supabase
        .from('templates')
        .select('*, placeholders:template_placeholders(*)')
        .eq('id', id)
        .single();

      await reply.send({ success: true, data: { template: updated } });
    }
  );
}
