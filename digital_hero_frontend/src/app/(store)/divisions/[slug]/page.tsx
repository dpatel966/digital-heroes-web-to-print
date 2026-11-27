'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { productService } from '@/services/product.service';
import type { Division, GalleryItem, Product } from '@/types/domain';

export default function DivisionPage() {
  const { slug } = useParams<{ slug: string }>();
  const [division, setDivision] = useState<Division | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    productService
      .getDivisionDetail(slug)
      .then((res) => {
        setDivision(res.division);
        setProducts(res.products);
        setGallery(res.gallery);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load division'))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12">
        <div className="h-64 animate-pulse rounded-2xl border border-rule bg-cream" />
      </div>
    );
  }
  if (!division) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 space-y-3">
        <div className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-900">
          {error || 'Division not found.'}
        </div>
        <Link href="/products" className="inline-block text-xs font-semibold text-copper-bright hover:underline">
          ← Browse All Print Divisions
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
      <div className="grid gap-8 rounded-2xl border border-rule bg-obsidian p-8 text-white lg:grid-cols-12 lg:items-center">
        <div className="space-y-3 lg:col-span-7">
          <span className="font-mono text-xs uppercase text-copper">Print Division</span>
          <h1 className="font-display text-3xl font-bold">{division.name}</h1>
          <p className="text-sm text-stonebase/80">{division.description}</p>
          <div className="flex flex-wrap gap-3 pt-2 font-mono text-xs text-stonebase/75">
            <span>DPI: {division.default_dpi}</span>
            <span>Bleed: {division.default_bleed_mm}mm</span>
            {division.supports_csv_merge && <span>CSV Batch Enabled</span>}
            {division.supports_laser_layers && <span>Vector Cut Layers</span>}
            {division.supports_monochrome_stamp && <span>Mono Ink Plate</span>}
          </div>
        </div>
        <div className="overflow-hidden rounded-xl border border-white/15 lg:col-span-5">
          <img src={division.hero_image_url} alt={division.name} className="w-full object-cover" />
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold">Configurable Products</h2>
        {products.length === 0 ? (
          <div className="rounded-2xl border border-rule bg-cream p-8 text-sm text-obsidian/70">
            No active configurable products in this division yet.
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((p) => (
              <div key={p.id} className="rounded-2xl border border-rule bg-cream p-5 space-y-3">
                <h3 className="font-display text-lg font-bold">{p.name}</h3>
                <p className="text-sm text-obsidian/75">{p.summary}</p>
                <Link
                  href={`/products/${p.slug}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-copper-bright px-4 py-2 text-xs font-semibold text-white hover:bg-copper"
                >
                  Configure & Design <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>

      {gallery.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-bold">Real Work Examples</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {gallery.map((g) => (
              <div key={g.id} className="overflow-hidden rounded-xl border border-rule bg-cream">
                <img src={g.image_url} alt={g.title} className="aspect-[16/10] w-full object-cover bg-obsidian" />
                <div className="p-4">
                  <h3 className="font-display text-base font-bold">{g.title}</h3>
                  <p className="mt-1 text-xs text-obsidian/70">{g.spec_summary}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
