import { getSupabaseAdmin } from '../../config/supabase.js';
import { AppError } from '../../shared/errors/app-error.js';
import { productsRepository } from '../products/products.repository.js';
import { computePriceBreakdown } from './pricing.calculator.js';

export const pricingService = {
  async calculateAuthoritative(lookup, input, actorId, persistAudit = false) {
    const supabase = getSupabaseAdmin();
    const { product } = await productsRepository.getDetailBySlugOrId({
      id: lookup.product_id,
      slug: lookup.product_slug,
    });

    const params = product.parameters;
    const rule = product.pricing_rule;
    if (!params || !rule) {
      throw new AppError(500, 'Product parameters or pricing rules are missing');
    }

    const [{ data: store }, { data: taxRows }] = await Promise.all([
      supabase.from('store_settings').select('*').eq('id', 1).single(),
      supabase.from('tax_settings').select('*').eq('is_active', true),
    ]);

    const activeTax =
      (taxRows ?? []).find((t) => t.tax_code === store?.default_tax_code) ??
      taxRows?.[0] ?? { tax_label: 'GST', rate_percent: 18 };

    const spec = {
      id: String(product.id),
      name: String(product.name),
      base_setup_fee: Number(rule.base_setup_fee),
      base_rate_per_sq_cm: Number(rule.base_rate_per_sq_cm),
      min_unit_price: Number(rule.min_unit_price),
      is_demo_pricing: Boolean(rule.is_demo_pricing ?? true),
      min_width_mm: Number(params.min_width_mm),
      max_width_mm: Number(params.max_width_mm),
      min_height_mm: Number(params.min_height_mm),
      max_height_mm: Number(params.max_height_mm),
      min_quantity: Number(params.min_quantity),
      max_quantity: Number(params.max_quantity),
      supported_orientations: params.supported_orientations ?? ['landscape'],
      materials: product.materials ?? [],
      finishes: product.finishes ?? product.product_finishes ?? [],
      volume_discounts: product.volume_discounts ?? [],
    };

    const breakdown = computePriceBreakdown(spec, input, {
      currency_code: store?.currency_code ?? 'INR',
      currency_symbol: store?.currency_symbol ?? '₹',
      tax_label: activeTax.tax_label,
      rate_percent: Number(activeTax.rate_percent),
    });

    if (persistAudit) {
      await supabase.from('price_calculations').insert({
        user_id: actorId ?? null,
        product_id: spec.id,
        configuration_snapshot: input,
        area_sq_cm: breakdown.area_sq_cm,
        quantity: breakdown.quantity,
        unit_price_net: breakdown.discounted_unit_net,
        discount_percent: breakdown.volume_discount_percent,
        subtotal_net: breakdown.subtotal_net,
        tax_rate_percent: breakdown.tax_rate_percent,
        tax_amount: breakdown.tax_amount,
        total_gross: breakdown.total_gross,
        currency_code: breakdown.currency_code,
      });
    }

    return { product, breakdown };
  },
};
