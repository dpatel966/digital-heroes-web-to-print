'use client';

import { useEffect, useState } from 'react';
import { pricingService } from '@/services/pricing.service';
import type { Orientation, PriceBreakdown } from '@/types/domain';
import { useDebounce } from './useDebounce';

export function usePricingCalculator(params: {
  productId?: string;
  width_mm: number;
  height_mm: number;
  orientation?: Orientation;
  material_code: string;
  finish_code?: string;
  quantity: number;
}) {
  const debounced = useDebounce(params, 180);
  const [breakdown, setBreakdown] = useState<PriceBreakdown | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!debounced.productId || !debounced.material_code) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    pricingService
      .calculateAuthoritative({
        product_id: debounced.productId,
        width_mm: debounced.width_mm,
        height_mm: debounced.height_mm,
        orientation: debounced.orientation,
        material_code: debounced.material_code,
        finish_code: debounced.finish_code,
        quantity: debounced.quantity,
      })
      .then((res) => {
        if (!cancelled) setBreakdown(res.breakdown);
      })
      .catch((err) => {
        if (!cancelled) {
          setBreakdown(null);
          setError(err instanceof Error ? err.message : 'Unable to calculate price');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    debounced.productId,
    debounced.width_mm,
    debounced.height_mm,
    debounced.orientation,
    debounced.material_code,
    debounced.finish_code,
    debounced.quantity,
  ]);

  return { breakdown, loading, error };
}
