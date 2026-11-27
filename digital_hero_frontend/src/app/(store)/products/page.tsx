'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, FileSpreadsheet } from 'lucide-react';
import { productService } from '@/services/product.service';
import type { Division, Product } from '@/types/domain';
import { formatCurrency } from '@/utils/format';

function ProductsCatalogInner() {
  const search = useSearchParams();
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [activeDivision, setActiveDivision] = useState(search.get('division') || 'ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    Promise.all([productService.listDivisions(), productService.listProducts()])
      .then(([d, p]) => {
        setDivisions(d.divisions);
        setProducts(p.products);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load product catalogue'))
      .finally(() => setLoading(false));
  }, []);

  const filtered =
    activeDivision === 'ALL'
      ? products
      : products.filter((p) => p.division?.slug === activeDivision);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="border-b border-rule pb-6">
        <span className="font-mono text-xs uppercase tracking-widest text-forest">
          Parameter-Driven Catalogue
        </span>
        <h1 className="mt-1 font-display text-3xl font-bold">Configure any print run without SKU bloat</h1>
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveDivision('ALL')}
            className={`rounded-md border px-3.5 py-1.5 font-mono text-xs ${
              activeDivision === 'ALL' ? 'border-obsidian bg-obsidian text-white' : 'border-rule bg-cream'
            }`}
          >
            All ({products.length})
          </button>
          {divisions.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setActiveDivision(d.slug)}
              className={`rounded-md border px-3.5 py-1.5 font-mono text-xs ${
                activeDivision === d.slug ? 'border-obsidian bg-obsidian text-white' : 'border-rule bg-cream'
              }`}
            >
              {d.name}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-80 animate-pulse rounded-2xl border border-rule bg-cream" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-rule bg-cream p-10 text-center space-y-3">
          <p className="font-display text-lg font-bold">No products found for this division</p>
          <p className="text-xs text-obsidian/70">Select another division filter or inspect All Products.</p>
          <button
            type="button"
            onClick={() => setActiveDivision('ALL')}
            className="rounded-lg bg-obsidian px-4 py-2 text-xs font-semibold text-white"
          >
            Show All Divisions
          </button>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((prod) => (
            <div key={prod.id} className="flex flex-col justify-between overflow-hidden rounded-2xl border border-rule bg-cream">
              <div>
                <div className="aspect-[16/9] bg-obsidian">
                  <img
                    src={prod.division?.hero_image_url || '/images/divisions/labels-stickers.svg'}
                    alt={prod.name}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="p-5 space-y-3">
                  <div className="flex justify-between font-mono text-[11px]">
                    <span className="text-forest font-semibold uppercase">{prod.division?.name}</span>
                    <span className="text-obsidian/60">{prod.output_dpi} DPI</span>
                  </div>
                  <h2 className="font-display text-xl font-bold">{prod.name}</h2>
                  <p className="text-sm text-obsidian/75">{prod.summary}</p>
                  <div className="rounded-lg border border-rule bg-white p-3 font-mono text-xs space-y-1">
                    <div className="flex justify-between">
                      <span className="text-obsidian/60">Bounds</span>
                      <span>
                        {prod.parameters?.min_width_mm}–{prod.parameters?.max_width_mm} ×{' '}
                        {prod.parameters?.min_height_mm}–{prod.parameters?.max_height_mm} mm
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-obsidian/60">Demo Floor</span>
                      <span>{formatCurrency(prod.pricing_rule?.min_unit_price ?? 5)}+</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-rule bg-white px-5 py-3.5">
                {prod.allow_csv_merge ? (
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 font-mono text-[10px] text-emerald-900">
                    <FileSpreadsheet className="h-3 w-3" /> CSV Batch Ready
                  </span>
                ) : (
                  <span className="font-mono text-[11px] text-obsidian/60">
                    {prod.base_bleed_mm}mm Bleed
                  </span>
                )}
                <Link
                  href={`/products/${prod.slug}`}
                  className="inline-flex items-center gap-1.5 rounded-md bg-copper-bright px-3.5 py-2 text-xs font-semibold text-white hover:bg-copper"
                >
                  Configure & Price <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProductsCatalogPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-10 font-mono text-xs">Loading catalogue...</div>}>
      <ProductsCatalogInner />
    </Suspense>
  );
}
