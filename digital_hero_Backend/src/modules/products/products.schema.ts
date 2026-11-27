import { z } from 'zod';

const parametersSchema = z.object({
  min_width_mm: z.number().positive(),
  max_width_mm: z.number().positive(),
  min_height_mm: z.number().positive(),
  max_height_mm: z.number().positive(),
  default_width_mm: z.number().positive(),
  default_height_mm: z.number().positive(),
  size_step_mm: z.number().positive().default(5),
  size_presets: z
    .array(z.object({ label: z.string(), width_mm: z.number().positive(), height_mm: z.number().positive() }))
    .default([]),
  supported_orientations: z.array(z.enum(['landscape', 'portrait', 'square'])).default(['landscape']),
  min_quantity: z.number().int().positive().default(1),
  max_quantity: z.number().int().positive().default(10000),
  allow_custom_dimensions: z.boolean().default(true),
});

const pricingRuleSchema = z.object({
  base_setup_fee: z.number().nonnegative().default(150),
  base_rate_per_sq_cm: z.number().nonnegative(),
  min_unit_price: z.number().nonnegative().default(5),
  is_demo_pricing: z.boolean().default(true),
});

export const createProductSchema = z.object({
  division_id: z.string().uuid(),
  category_id: z.string().uuid().nullable().optional(),
  slug: z.string().min(2),
  name: z.string().min(2),
  summary: z.string().default(''),
  description: z.string().default(''),
  base_bleed_mm: z.number().nonnegative().default(3),
  safe_margin_mm: z.number().nonnegative().default(4),
  output_dpi: z.number().int().min(150).default(300),
  allow_designer: z.boolean().default(true),
  allow_upload: z.boolean().default(true),
  allow_csv_merge: z.boolean().default(false),
  is_active: z.boolean().default(true),
  parameters: parametersSchema,
  pricing_rule: pricingRuleSchema,
  material_ids: z.array(z.string().uuid()).default([]),
  finishes: z
    .array(z.object({ code: z.string(), name: z.string(), unit_surcharge: z.number().nonnegative() }))
    .default([{ code: 'standard', name: 'Standard Finish', unit_surcharge: 0 }]),
  volume_discounts: z
    .array(z.object({ min_quantity: z.number().int().positive(), discount_percent: z.number().min(0).max(90) }))
    .default([{ min_quantity: 10, discount_percent: 0 }]),
});

export const updateProductSchema = createProductSchema.partial();

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
