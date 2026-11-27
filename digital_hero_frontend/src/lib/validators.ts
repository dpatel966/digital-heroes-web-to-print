import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const registerSchema = z.object({
  full_name: z.string().min(2, 'Enter your full name or studio name'),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const checkoutAddressSchema = z.object({
  name: z.string().min(2, 'Recipient name is required'),
  phone: z.string().min(8, 'Phone number is required'),
  line1: z.string().min(3, 'Street address is required'),
  city: z.string().min(2, 'City is required'),
  state: z.string().min(2, 'State is required'),
  postal_code: z.string().min(4, 'PIN / Postal code is required'),
  country: z.string().default('India'),
  customer_notes: z.string().max(1000).optional().default(''),
});

export type LoginFormValues = z.infer<typeof loginSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;
export type CheckoutAddressValues = z.infer<typeof checkoutAddressSchema>;
