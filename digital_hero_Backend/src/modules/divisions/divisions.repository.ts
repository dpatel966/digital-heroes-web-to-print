import { getSupabaseAdmin } from '../../config/supabase.js';
import { AppError } from '../../shared/errors/app-error.js';
import type { CreateDivisionInput, CreateGalleryInput, UpdateDivisionInput } from './divisions.schema.js';

export const divisionsRepository = {
  async listActive() {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('divisions')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });
    if (error) throw new AppError(500, error.message);
    return data ?? [];
  },

  async getBySlugWithProducts(slug: string) {
    const supabase = getSupabaseAdmin();
    const { data: division, error } = await supabase
      .from('divisions')
      .select('*')
      .eq('slug', slug)
      .single();
    if (error || !division) throw new AppError(404, `Division "${slug}" not found`);

    const [{ data: products }, { data: gallery }] = await Promise.all([
      supabase
        .from('products')
        .select('*, product_parameters(*), pricing_rules(*)')
        .eq('division_id', division.id)
        .eq('is_active', true),
      supabase
        .from('gallery_items')
        .select('*')
        .eq('division_id', division.id)
        .eq('is_active', true)
        .order('sort_order', { ascending: true }),
    ]);

    return { division, products: products ?? [], gallery: gallery ?? [] };
  },

  async listGallery(divisionSlug?: string) {
    const supabase = getSupabaseAdmin();
    let query = supabase
      .from('gallery_items')
      .select('*, division:divisions!inner(id, slug, name), product:products(id, slug, name)')
      .eq('is_active', true);

    if (divisionSlug && divisionSlug !== 'ALL') {
      query = query.eq('division.slug', divisionSlug);
    }

    const { data, error } = await query.order('sort_order', { ascending: true });
    if (error) throw new AppError(500, error.message);
    return data ?? [];
  },

  async create(input: CreateDivisionInput) {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.from('divisions').insert(input).select('*').single();
    if (error) throw new AppError(400, error.message);
    return data;
  },

  async update(id: string, input: UpdateDivisionInput) {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.from('divisions').update(input).eq('id', id).select('*').single();
    if (error || !data) throw new AppError(404, error?.message ?? 'Division not found');
    return data;
  },

  async createGalleryItem(input: CreateGalleryInput) {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.from('gallery_items').insert(input).select('*').single();
    if (error) throw new AppError(400, error.message);
    return data;
  },

  async deleteGalleryItem(id: string) {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from('gallery_items').delete().eq('id', id);
    if (error) throw new AppError(400, error.message);
  },
};
