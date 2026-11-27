import { apiFetch } from './api-client';
import type { Orientation, PriceBreakdown } from '@/types/domain';

export const pricingService = {
  calculateAuthoritative(payload: {
    product_id?: string;
    product_slug?: string;
    width_mm: number;
    height_mm: number;
    orientation?: Orientation;
    material_code: string;
    finish_code?: string;
    quantity: number;
  }) {
    return apiFetch<{ breakdown: PriceBreakdown }>('/pricing/calculate', {
      method: 'POST',
      body: JSON.stringify(payload),
      skipAuth: true,
    });
  },
};
