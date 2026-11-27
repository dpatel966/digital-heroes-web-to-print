'use client';

import { useEffect, useState } from 'react';
import { InstantCalculator } from '@/components/pricing/InstantCalculator';
import { productService } from '@/services/product.service';
import type { Product } from '@/types/domain';

export default function PricingCalculatorPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    productService
      .listProducts()
      .then((res) => setProducts(res.products))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load pricing matrix'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div>
        <span className="font-mono text-xs uppercase text-forest">§ 05 · Transactional Pricing</span>
        <h1 className="mt-1 font-display text-3xl font-bold">Instant Print Pricing Calculator</h1>
        <p className="mt-1 text-sm text-obsidian/75">
          All calculations are verified on the backend using area, substrate multiplier,
          finish surcharge, volume discount tiers, and configurable GST.
        </p>
      </div>
      {error && (
        <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900">
          {error}
        </div>
      )}
      <InstantCalculator products={products} loadingProducts={loading} />
    </div>
  );
}
