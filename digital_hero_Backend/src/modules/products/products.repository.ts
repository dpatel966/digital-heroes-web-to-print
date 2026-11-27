import { getSupabaseAdmin } from '../../config/supabase.js';
import { AppError } from '../../shared/errors/app-error.js';
import type { CreateProductInput, UpdateProductInput } from './products.schema.js';

const PRODUCT_SELECT = `
  *,
  division:divisions(*),
  category:categories(*),
  parameters:product_parameters(*),
  pricing_rule:pricing_rules(*),
  volume_discounts(*),
  product_finishes(*),
  product_materials(*, material:materials(*))
`;

function normalizeProduct(row: Record<string, unknown>) {
  const paramsRaw = Array.isArray(row.parameters) ? row.parameters[0] : row.parameters;
  const pricingRaw = Array.isArray(row.pricing_rule) ? row.pricing_rule[0] : row.pricing_rule;
  const prodMaterials = Array.isArray(row.product_materials) ? row.product_materials : [];
  const materials = prodMaterials.map((pm: Record<string, unknown>) => {
    const mat = (pm.material ?? {}) as Record<string, unknown>;
    return {
      id: mat.id,
      code: mat.code,
      name: mat.name,
      thickness_mm: mat.thickness_mm,
      multiplier: Number(pm.override_multiplier ?? mat.price_multiplier ?? 1),
      is_default: Boolean(pm.is_default),
    };
  });

  const finishes = Array.isArray(row.product_finishes)
    ? row.product_finishes.filter((f: Record<string, unknown>) => f.is_active !== false)
    : [];

  const volumeDiscounts = Array.isArray(row.volume_discounts)
    ? [...row.volume_discounts].sort(
        (a: Record<string, unknown>, b: Record<string, unknown>) =>
          Number(a.min_quantity) - Number(b.min_quantity)
      )
    : [];

  return {
    ...row,
    parameters: paramsRaw ?? null,
    pricing_rule: pricingRaw ?? null,
    materials,
    finishes,
    volume_discounts: volumeDiscounts,
  };
}

export const productsRepository = {
  async listProducts(opts: { onlyActive: boolean; divisionSlug?: string }) {
    const supabase = getSupabaseAdmin();
    let query = supabase.from('products').select(PRODUCT_SELECT);
    if (opts.onlyActive) {
      query = query.eq('is_active', true);
    }
    const { data, error } = await query.order('name', { ascending: true });
    if (error) throw new AppError(500, error.message);

    let list = (data ?? []).map((r) => normalizeProduct(r as Record<string, unknown>));
    if (opts.divisionSlug && opts.divisionSlug !== 'ALL') {
      list = list.filter((p: Record<string, unknown>) => {
        const div = p.division as { slug?: string } | null;
        return div?.slug === opts.divisionSlug;
      });
    }
    return list;
  },

  async getDetailBySlugOrId(lookup: { slug?: string; id?: string }) {
    const supabase = getSupabaseAdmin();
    let query = supabase.from('products').select(PRODUCT_SELECT);
    if (lookup.slug) query = query.eq('slug', lookup.slug);
    if (lookup.id) query = query.eq('id', lookup.id);

    const { data: product, error } = await query.single();
    if (error || !product) {
      throw new AppError(404, `Product not found`);
    }

    const { data: templates } = await supabase
      .from('templates')
      .select('*, placeholders:template_placeholders(*)')
      .eq('product_id', product.id)
      .eq('is_active', true)
      .order('name', { ascending: true });

    const normalizedTemplates = (templates ?? []).map((t) => ({
      ...t,
      placeholders: Array.isArray(t.placeholders)
        ? [...t.placeholders].sort((a, b) => Number(a.sort_order) - Number(b.sort_order))
        : [],
    }));

    return {
      product: normalizeProduct(product as Record<string, unknown>),
      templates: normalizedTemplates,
    };
  },

  async createWithRelations(input: CreateProductInput) {
    const supabase = getSupabaseAdmin();
    const { data: product, error } = await supabase
      .from('products')
      .insert({
        division_id: input.division_id,
        category_id: input.category_id ?? null,
        slug: input.slug,
        name: input.name,
        summary: input.summary,
        description: input.description,
        base_bleed_mm: input.base_bleed_mm,
        safe_margin_mm: input.safe_margin_mm,
        output_dpi: input.output_dpi,
        allow_designer: input.allow_designer,
        allow_upload: input.allow_upload,
        allow_csv_merge: input.allow_csv_merge,
        is_active: input.is_active,
      })
      .select('id')
      .single();

    if (error || !product) throw new AppError(400, error?.message ?? 'Failed to create product');

    await Promise.all([
      supabase.from('product_parameters').insert({
        product_id: product.id,
        ...input.parameters,
      }),
      supabase.from('pricing_rules').insert({
        product_id: product.id,
        ...input.pricing_rule,
      }),
    ]);

    if (input.material_ids.length > 0) {
      await supabase.from('product_materials').insert(
        input.material_ids.map((mId, idx) => ({
          product_id: product.id,
          material_id: mId,
          is_default: idx === 0,
        }))
      );
    }

    if (input.finishes.length > 0) {
      await supabase.from('product_finishes').insert(
        input.finishes.map((f, idx) => ({
          product_id: product.id,
          code: f.code,
          name: f.name,
          unit_surcharge: f.unit_surcharge,
          is_default: idx === 0,
        }))
      );
    }

    if (input.volume_discounts.length > 0) {
      await supabase.from('volume_discounts').insert(
        input.volume_discounts.map((v) => ({
          product_id: product.id,
          min_quantity: v.min_quantity,
          discount_percent: v.discount_percent,
        }))
      );
    }

    const detail = await this.getDetailBySlugOrId({ id: product.id });
    return detail.product;
  },

  async updateWithRelations(id: string, input: UpdateProductInput) {
    const supabase = getSupabaseAdmin();
    const { parameters, pricing_rule, material_ids, finishes, volume_discounts, ...coreFields } = input;

    if (Object.keys(coreFields).length > 0) {
      const { error } = await supabase.from('products').update(coreFields).eq('id', id);
      if (error) throw new AppError(400, error.message);
    }
    if (parameters) {
      await supabase.from('product_parameters').update(parameters).eq('product_id', id);
    }
    if (pricing_rule) {
      await supabase.from('pricing_rules').update(pricing_rule).eq('product_id', id);
    }
    if (material_ids) {
      await supabase.from('product_materials').delete().eq('product_id', id);
      if (material_ids.length > 0) {
        await supabase.from('product_materials').insert(
          material_ids.map((mId, idx) => ({ product_id: id, material_id: mId, is_default: idx === 0 }))
        );
      }
    }
    if (finishes) {
      await supabase.from('product_finishes').delete().eq('product_id', id);
      if (finishes.length > 0) {
        await supabase.from('product_finishes').insert(
          finishes.map((f, idx) => ({
            product_id: id,
            code: f.code,
            name: f.name,
            unit_surcharge: f.unit_surcharge,
            is_default: idx === 0,
          }))
        );
      }
    }
    if (volume_discounts) {
      await supabase.from('volume_discounts').delete().eq('product_id', id);
      if (volume_discounts.length > 0) {
        await supabase.from('volume_discounts').insert(
          volume_discounts.map((v) => ({
            product_id: id,
            min_quantity: v.min_quantity,
            discount_percent: v.discount_percent,
          }))
        );
      }
    }

    const detail = await this.getDetailBySlugOrId({ id });
    return detail.product;
  },
};
