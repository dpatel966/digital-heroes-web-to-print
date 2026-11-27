import { z } from 'zod';

const addressSchema = z.object({
  name: z.string().default(''),
  line1: z.string().default(''),
  city: z.string().default(''),
  state: z.string().default(''),
  postal_code: z.string().default(''),
  country: z.string().default('India'),
  phone: z.string().default(''),
});

export const orderItemInputSchema = z.object({
  product_id: z.string().uuid(),
  saved_design_id: z.string().uuid().nullable().optional(),
  template_id: z.string().uuid().nullable().optional(),
  uploaded_artwork_id: z.string().uuid().nullable().optional(),
  csv_upload_id: z.string().uuid().nullable().optional(),
  design_mode: z.enum(['template', 'upload']).default('template'),
  width_mm: z.number().positive(),
  height_mm: z.number().positive(),
  orientation: z.enum(['landscape', 'portrait', 'square']).default('landscape'),
  material_code: z.string().min(1),
  finish_code: z.string().default('none'),
  quantity: z.number().int().positive(),
  design_payload: z.record(z.unknown()).default({}),
});

export const createOrderSchema = z.object({
  items: z.array(orderItemInputSchema).min(1),
  shipping_address: addressSchema.default({}),
  billing_address: addressSchema.default({}),
  customer_notes: z.string().max(1000).default(''),
  as_quote: z.boolean().default(false),
  save_designs: z.boolean().default(true),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
