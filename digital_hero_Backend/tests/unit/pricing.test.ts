import { describe, expect, it } from 'vitest';
import { computePriceBreakdown, type PricingProductSpec, type PricingTaxSpec } from '../../src/modules/pricing/pricing.calculator.js';

const demoSpec: PricingProductSpec = {
  id: 'prod-demo-1',
  name: 'Custom Die-Cut Labels',
  base_setup_fee: 150,
  base_rate_per_sq_cm: 0.42,
  min_unit_price: 4,
  is_demo_pricing: true,
  min_width_mm: 20,
  max_width_mm: 300,
  min_height_mm: 20,
  max_height_mm: 300,
  min_quantity: 25,
  max_quantity: 25000,
  supported_orientations: ['landscape', 'portrait', 'square'],
  materials: [
    { code: 'matte-vinyl', name: 'Waterproof Matte Vinyl', multiplier: 1.0 },
    { code: 'clear-bopp', name: 'Crystal Clear BOPP', multiplier: 1.2 },
  ],
  finishes: [
    { code: 'uncoated', name: 'Raw Uncoated', unit_surcharge: 0 },
    { code: 'matte-lam', name: 'Matte Laminate', unit_surcharge: 0.6 },
  ],
  volume_discounts: [
    { min_quantity: 25, discount_percent: 0 },
    { min_quantity: 100, discount_percent: 15 },
    { min_quantity: 250, discount_percent: 25 },
  ],
};

const taxSpec: PricingTaxSpec = {
  currency_code: 'INR',
  currency_symbol: '₹',
  tax_label: 'GST',
  rate_percent: 18,
};

describe('Pricing & Volume Discount Engine', () => {
  it('calculates dynamic size area, volume discount, and tax correctly', () => {
    const res = computePriceBreakdown(
      demoSpec,
      {
        width_mm: 100,
        height_mm: 50,
        material_code: 'matte-vinyl',
        finish_code: 'uncoated',
        quantity: 100,
      },
      taxSpec
    );

    expect(res.area_sq_cm).toBe(50);
    expect(res.volume_discount_percent).toBe(15);
    expect(res.total_gross).toBeCloseTo(res.subtotal_net + res.tax_amount, 2);
    expect(res.next_tier?.min_quantity).toBe(250);
  });

  it('rejects dimensions or quantities outside product bounds', () => {
    expect(() =>
      computePriceBreakdown(
        demoSpec,
        { width_mm: 10, height_mm: 50, material_code: 'matte-vinyl', quantity: 50 },
        taxSpec
      )
    ).toThrow(/Width must be between/);

    expect(() =>
      computePriceBreakdown(
        demoSpec,
        { width_mm: 80, height_mm: 50, material_code: 'matte-vinyl', quantity: 5 },
        taxSpec
      )
    ).toThrow(/Quantity must be between/);
  });
});
