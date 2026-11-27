import { z } from 'zod';

export const createDivisionSchema = z.object({
  slug: z.string().min(2),
  name: z.string().min(2),
  tagline: z.string().default(''),
  description: z.string().default(''),
  sort_order: z.number().int().default(0),
  default_bleed_mm: z.number().nonnegative().default(3),
  default_dpi: z.number().int().min(150).default(300),
  supports_csv_merge: z.boolean().default(false),
  supports_laser_layers: z.boolean().default(false),
  supports_monochrome_stamp: z.boolean().default(false),
  hero_image_url: z.string().default('/images/divisions/labels-stickers.svg'),
  is_active: z.boolean().default(true),
});

export const updateDivisionSchema = createDivisionSchema.partial();

export const createGallerySchema = z.object({
  division_id: z.string().uuid(),
  product_id: z.string().uuid().nullable().optional(),
  title: z.string().min(2),
  spec_summary: z.string().default(''),
  material_tag: z.string().default(''),
  dimensions_label: z.string().default(''),
  image_url: z.string().min(1),
  sort_order: z.number().int().default(0),
  is_featured: z.boolean().default(false),
});

export type CreateDivisionInput = z.infer<typeof createDivisionSchema>;
export type UpdateDivisionInput = z.infer<typeof updateDivisionSchema>;
export type CreateGalleryInput = z.infer<typeof createGallerySchema>;
