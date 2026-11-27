import { z } from 'zod';

const addressSchema = z.object({
  name: z.string().max(120).optional().default(''),
  line1: z.string().max(250).optional().default(''),
  city: z.string().max(100).optional().default(''),
  state: z.string().max(100).optional().default(''),
  postal_code: z.string().max(20).optional().default(''),
  country: z.string().max(80).optional().default('India'),
  phone: z.string().max(32).optional().default(''),
});

export const updateProfileSchema = z.object({
  full_name: z.string().min(1).max(120).optional(),
  phone: z.string().max(32).optional(),
  company_name: z.string().max(120).optional(),
  default_shipping_address: addressSchema.optional(),
  default_billing_address: addressSchema.optional(),
});

export const adminUpdateUserSchema = z.object({
  is_active: z.boolean().optional(),
  role: z.enum(['customer', 'admin']).optional(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type AdminUpdateUserInput = z.infer<typeof adminUpdateUserSchema>;
