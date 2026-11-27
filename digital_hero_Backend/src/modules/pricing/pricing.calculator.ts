import { AppError } from '../../shared/errors/app-error.js';
import type { Orientation } from '../../shared/types/common.js';

export interface PricingProductSpec {
  id: string;
  name: string;
  base_setup_fee: number;
  base_rate_per_sq_cm: number;
  min_unit_price: number;
  is_demo_pricing: boolean;
  min_width_mm: number;
  max_width_mm: number;
  min_height_mm: number;
  max_height_mm: number;
  min_quantity: number;
  max_quantity: number;
  supported_orientations: Orientation[];
  materials: Array<{ code: string; name: string; multiplier: number }>;
  finishes: Array<{ code: string; name: string; unit_surcharge: number }>;
  volume_discounts: Array<{ min_quantity: number; discount_percent: number }>;
}

export interface PricingTaxSpec {
  currency_code: string;
  currency_symbol: string;
  tax_label: string;
  rate_percent: number;
}

export interface PriceCalculationInput {
  width_mm: number;
  height_mm: number;
  orientation?: Orientation;
  material_code: string;
  finish_code?: string;
  quantity: number;
}

export interface PriceBreakdownResult {
  currency_code: string;
  currency_symbol: string;
  tax_label: string;
  tax_rate_percent: number;
  is_demo_pricing: boolean;
  area_sq_cm: number;
  quantity: number;
  material_name: string;
  finish_name: string;
  base_unit_net: number;
  volume_discount_percent: number;
  discounted_unit_net: number;
  unit_gross_incl_tax: number;
  subtotal_net: number;
  discount_savings: number;
  tax_amount: number;
  total_gross: number;
  next_tier: {
    min_quantity: number;
    discount_percent: number;
    units_needed: number;
  } | null;
}

function roundMoney(v: number): number {
  return Math.round((v + Number.EPSILON) * 100) / 100;
}

function roundUnit(v: number): number {
  return Math.round((v + Number.EPSILON) * 10000) / 10000;
}

export function computePriceBreakdown(
  spec: PricingProductSpec,
  input: PriceCalculationInput,
  tax: PricingTaxSpec
): PriceBreakdownResult {
  const width = Number(input.width_mm);
  const height = Number(input.height_mm);
  const qty = Math.floor(Number(input.quantity));

  if (!Number.isFinite(width) || width < spec.min_width_mm || width > spec.max_width_mm) {
    throw new AppError(400, `Width must be between ${spec.min_width_mm}mm and ${spec.max_width_mm}mm`);
  }
  if (!Number.isFinite(height) || height < spec.min_height_mm || height > spec.max_height_mm) {
    throw new AppError(400, `Height must be between ${spec.min_height_mm}mm and ${spec.max_height_mm}mm`);
  }
  if (!Number.isInteger(qty) || qty < spec.min_quantity || qty > spec.max_quantity) {
    throw new AppError(400, `Quantity must be between ${spec.min_quantity} and ${spec.max_quantity}`);
  }

  const orientation = input.orientation ?? spec.supported_orientations[0] ?? 'landscape';
  if (!spec.supported_orientations.includes(orientation)) {
    throw new AppError(400, `Orientation "${orientation}" is not supported for ${spec.name}`);
  }

  const material = spec.materials.find((m) => m.code === input.material_code);
  if (!material) {
    throw new AppError(400, `Material "${input.material_code}" is not configured for ${spec.name}`);
  }

  const finish =
    spec.finishes.find((f) => f.code === input.finish_code) ??
    spec.finishes[0] ?? { code: 'none', name: 'Standard', unit_surcharge: 0 };

  const areaSqCm = roundMoney((width * height) / 100);
  const setupAmortized = spec.base_setup_fee / qty;
  const rawUnit = Math.max(
    spec.min_unit_price,
    setupAmortized + areaSqCm * spec.base_rate_per_sq_cm * material.multiplier + finish.unit_surcharge
  );

  const sortedTiers = [...spec.volume_discounts].sort((a, b) => a.min_quantity - b.min_quantity);
  let activeTier = { min_quantity: spec.min_quantity, discount_percent: 0 };
  for (const t of sortedTiers) {
    if (qty >= t.min_quantity) activeTier = t;
  }

  const nextTier = sortedTiers.find(
    (t) => t.min_quantity > qty && t.discount_percent > activeTier.discount_percent
  );

  const discountPct = Number(activeTier.discount_percent);
  const discountedUnitNet = roundUnit(rawUnit * (1 - discountPct / 100));
  const rawSubtotal = roundMoney(rawUnit * qty);
  const subtotalNet = roundMoney(discountedUnitNet * qty);
  const discountSavings = roundMoney(Math.max(0, rawSubtotal - subtotalNet));
  const taxAmount = roundMoney(subtotalNet * (tax.rate_percent / 100));
  const totalGross = roundMoney(subtotalNet + taxAmount);

  return {
    currency_code: tax.currency_code,
    currency_symbol: tax.currency_symbol,
    tax_label: tax.tax_label,
    tax_rate_percent: tax.rate_percent,
    is_demo_pricing: spec.is_demo_pricing,
    area_sq_cm: areaSqCm,
    quantity: qty,
    material_name: material.name,
    finish_name: finish.name,
    base_unit_net: roundUnit(rawUnit),
    volume_discount_percent: discountPct,
    discounted_unit_net: discountedUnitNet,
    unit_gross_incl_tax: roundUnit(totalGross / qty),
    subtotal_net: subtotalNet,
    discount_savings: discountSavings,
    tax_amount: taxAmount,
    total_gross: totalGross,
    next_tier: nextTier
      ? {
          min_quantity: nextTier.min_quantity,
          discount_percent: nextTier.discount_percent,
          units_needed: nextTier.min_quantity - qty,
        }
      : null,
  };
}
