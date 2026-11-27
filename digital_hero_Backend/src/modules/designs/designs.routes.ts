import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { STORAGE_BUCKETS, createSignedDownloadUrl } from '../../config/storage.js';
import { getSupabaseAdmin } from '../../config/supabase.js';
import { authenticate } from '../../middleware/authentication.js';
import { parseWithSchema } from '../../middleware/validation.js';
import { AppError } from '../../shared/errors/app-error.js';
import type { CanvasDesignPayload, PrintZoneSpec } from '../../shared/types/common.js';
import {
  clampElementToPrintZone,
  evaluateDesignReadiness,
} from '../../shared/utils/print-constraints.js';

const designSchema = z.object({
  product_id: z.string().uuid(),
  template_id: z.string().uuid().nullable().optional(),
  title: z.string().min(1).max(140),
  design_mode: z.enum(['template', 'upload']).default('template'),
  config_snapshot: z.record(z.unknown()).default({}),
  canvas_json: z.record(z.unknown()).default({}),
  uploaded_artwork_id: z.string().uuid().nullable().optional(),
});

export async function designsRoutes(app: FastifyInstance): Promise<void> {
  app.get('/designs', { preHandler: [authenticate] }, async (req, reply) => {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('saved_designs')
      .select(
        '*, product:products(id, slug, name, division:divisions(slug, name)), template:templates(id, name), uploaded_artworks(*)'
      )
      .eq('user_id', req.actor!.id)
      .order('updated_at', { ascending: false });
    if (error) throw new AppError(500, error.message);

    const designs = await Promise.all(
      (data ?? []).map(async (d) => {
        const art = Array.isArray(d.uploaded_artworks) ? d.uploaded_artworks[0] : null;
        const preview_url = art?.storage_path
          ? await createSignedDownloadUrl(STORAGE_BUCKETS.CUSTOMER_ARTWORK, art.storage_path, 3600)
          : null;
        return { ...d, preview_url };
      })
    );

    await reply.send({ success: true, data: { designs } });
  });

  app.get('/designs/:id', { preHandler: [authenticate] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('saved_designs')
      .select('*, design_elements(*), design_versions(*), uploaded_artworks(*)')
      .eq('id', id)
      .eq('user_id', req.actor!.id)
      .single();
    if (error || !data) throw new AppError(404, 'Saved design not found');

    const urlCache = new Map<string, string | null>();
    const signPath = async (storagePath: string): Promise<string | null> => {
      if (urlCache.has(storagePath)) return urlCache.get(storagePath) ?? null;
      const signed = await createSignedDownloadUrl(STORAGE_BUCKETS.CUSTOMER_ARTWORK, storagePath, 3600);
      urlCache.set(storagePath, signed);
      return signed;
    };

    const canvasJson = (data.canvas_json ?? {}) as Record<string, unknown>;
    const rawElements = Array.isArray(canvasJson.elements)
      ? (canvasJson.elements as Array<Record<string, unknown>>)
      : [];

    const hydratedElements = await Promise.all(
      rawElements.map(async (el) => {
        if (el.type === 'image' && typeof el.storage_path === 'string' && el.storage_path) {
          const signedUrl = await signPath(el.storage_path);
          return signedUrl ? { ...el, preview_url: signedUrl } : el;
        }
        return el;
      })
    );

    const rawUploads = Array.isArray(data.uploaded_artworks)
      ? (data.uploaded_artworks as Array<Record<string, unknown>>)
      : [];
    const hydratedUploads = await Promise.all(
      rawUploads.map(async (art) => {
        const path = typeof art.storage_path === 'string' ? art.storage_path : '';
        const preview_url = path ? await signPath(path) : null;
        return { ...art, preview_url };
      })
    );

    const element_preview_urls: Record<string, string> = {};
    for (const [k, v] of urlCache.entries()) {
      if (v) element_preview_urls[k] = v;
    }

    await reply.send({
      success: true,
      data: {
        design: {
          ...data,
          canvas_json: {
            ...canvasJson,
            elements: hydratedElements,
          },
          uploaded_artworks: hydratedUploads,
          element_preview_urls,
        },
      },
    });
  });

  app.post('/designs', { preHandler: [authenticate] }, async (req, reply) => {
    const body = parseWithSchema(designSchema, req.body);
    const supabase = getSupabaseAdmin();

    const { data: product, error: pErr } = await supabase
      .from('products')
      .select('*, parameters:product_parameters(*)')
      .eq('id', body.product_id)
      .single();
    if (pErr || !product) throw new AppError(404, 'Product not found');

    let printZones: PrintZoneSpec = {
      bleed_mm: Number(product.base_bleed_mm),
      trim_width_mm: Number(body.canvas_json.width_mm ?? product.parameters?.[0]?.default_width_mm ?? 100),
      trim_height_mm: Number(body.canvas_json.height_mm ?? product.parameters?.[0]?.default_height_mm ?? 60),
      safe_inset_mm: Number(product.safe_margin_mm),
      exclusion_zones: [],
    };

    if (body.template_id) {
      const { data: tpl } = await supabase
        .from('templates')
        .select('print_zones')
        .eq('id', body.template_id)
        .single();
      if (tpl?.print_zones) {
        printZones = {
          ...(tpl.print_zones as PrintZoneSpec),
          trim_width_mm: printZones.trim_width_mm,
          trim_height_mm: printZones.trim_height_mm,
        };
      }
    }

    const rawElements = Array.isArray(body.canvas_json.elements) ? body.canvas_json.elements : [];
    const sanitized: CanvasDesignPayload = {
      width_mm: printZones.trim_width_mm,
      height_mm: printZones.trim_height_mm,
      bleed_mm: printZones.bleed_mm,
      safe_margin_mm: printZones.safe_inset_mm,
      background_color:
        typeof body.canvas_json.background_color === 'string'
          ? body.canvas_json.background_color
          : '#FFFFFF',
      elements: rawElements.map((el) => clampElementToPrintZone(el, printZones)),
      placeholder_values:
        typeof body.canvas_json.placeholder_values === 'object' && body.canvas_json.placeholder_values
          ? (body.canvas_json.placeholder_values as Record<string, string>)
          : {},
    };

    let uploadMeta: { file_ext?: string; width_px?: number; height_px?: number; target_dpi?: number } | undefined;
    if (body.uploaded_artwork_id) {
      const { data: art } = await supabase
        .from('uploaded_artworks')
        .select('*')
        .eq('id', body.uploaded_artwork_id)
        .eq('user_id', req.actor!.id)
        .single();
      if (art) {
        uploadMeta = {
          file_ext: art.file_ext,
          width_px: art.width_px ?? undefined,
          height_px: art.height_px ?? undefined,
          target_dpi: product.output_dpi,
        };
      }
    }

    const readiness = evaluateDesignReadiness(
      body.design_mode === 'template' ? sanitized : null,
      printZones,
      uploadMeta
    );

    const { data: created, error } = await supabase
      .from('saved_designs')
      .insert({
        user_id: req.actor!.id,
        product_id: body.product_id,
        template_id: body.template_id ?? null,
        title: body.title,
        design_mode: body.design_mode,
        config_snapshot: body.config_snapshot,
        canvas_json: sanitized,
        readiness_score: readiness.score,
        readiness_checks: readiness.checks,
      })
      .select('*')
      .single();
    if (error || !created) throw new AppError(500, error?.message ?? 'Failed to save design');

    if (sanitized.elements.length > 0) {
      await supabase.from('design_elements').insert(
        sanitized.elements.map((el, idx) => ({
          saved_design_id: created.id,
          element_type: el.type,
          placeholder_key: el.placeholderKey ?? null,
          x_mm: el.x_mm,
          y_mm: el.y_mm,
          width_mm: el.width_mm,
          height_mm: el.height_mm,
          rotation_deg: el.rotation_deg ?? 0,
          layer_order: idx,
          style_props: { color: el.color, font_family: el.font_family, font_size_pt: el.font_size_pt },
          content: el.text ?? '',
        }))
      );
    }

    await supabase.from('design_versions').insert({
      saved_design_id: created.id,
      version_number: 1,
      canvas_json: sanitized,
      created_by: req.actor!.id,
    });

    if (body.uploaded_artwork_id) {
      await supabase
        .from('uploaded_artworks')
        .update({ saved_design_id: created.id })
        .eq('id', body.uploaded_artwork_id)
        .eq('user_id', req.actor!.id);
    }

    await reply.status(201).send({ success: true, data: { design: created, readiness } });
  });

  app.delete('/designs/:id', { preHandler: [authenticate] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const supabase = getSupabaseAdmin();
    await supabase.from('saved_designs').delete().eq('id', id).eq('user_id', req.actor!.id);
    await reply.send({ success: true, data: { deleted: true } });
  });
}
