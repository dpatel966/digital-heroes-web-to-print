'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { productService } from '@/services/product.service';
import type { Division, GalleryItem } from '@/types/domain';

export default function GalleryPage() {
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [active, setActive] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    Promise.all([productService.listDivisions(), productService.listGallery()])
      .then(([d, g]) => {
        setDivisions(d.divisions);
        setItems(g.items);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load gallery items'))
      .finally(() => setLoading(false));
  }, []);

  const visible = active === 'ALL' ? items : items.filter((i) => i.division?.slug === active);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div>
        <span className="font-mono text-xs uppercase text-forest">Production Showcase</span>
        <h1 className="mt-1 font-display text-3xl font-bold">Real Print Work by Division</h1>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActive('ALL')}
          className={`rounded-md border px-3 py-1.5 font-mono text-xs ${
            active === 'ALL' ? 'border-obsidian bg-obsidian text-white' : 'border-rule bg-cream'
          }`}
        >
          All ({items.length})
        </button>
        {divisions.map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => setActive(d.slug)}
            className={`rounded-md border px-3 py-1.5 font-mono text-xs ${
              active === d.slug ? 'border-obsidian bg-obsidian text-white' : 'border-rule bg-cream'
            }`}
          >
            {d.name}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-72 animate-pulse rounded-xl border border-rule bg-cream" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-xl border border-rule bg-cream p-10 text-center space-y-3">
          <p className="font-display text-lg font-bold">No showcase items for this division yet</p>
          <button
            type="button"
            onClick={() => setActive('ALL')}
            className="rounded-lg bg-obsidian px-4 py-2 text-xs font-semibold text-white"
          >
            View All Samples
          </button>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((g) => (
            <div key={g.id} className="overflow-hidden rounded-xl border border-rule bg-cream">
              <img src={g.image_url} alt={g.title} className="aspect-[16/10] w-full bg-obsidian object-cover" />
              <div className="p-4 space-y-1.5">
                <div className="flex justify-between font-mono text-[11px] text-forest">
                  <span>{g.division?.name}</span>
                  <span>{g.dimensions_label}</span>
                </div>
                <h2 className="font-display text-base font-bold">{g.title}</h2>
                <p className="text-xs text-obsidian/70">{g.spec_summary}</p>
                {g.product?.slug && (
                  <Link href={`/products/${g.product.slug}`} className="inline-block pt-1 text-xs font-semibold text-copper-bright hover:underline">
                    Order This Format →
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
