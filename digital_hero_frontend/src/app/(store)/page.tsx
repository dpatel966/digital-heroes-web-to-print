'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, FileCheck2, Layers, Printer, ShieldCheck } from 'lucide-react';
import { InstantCalculator } from '@/components/pricing/InstantCalculator';
import { productService } from '@/services/product.service';
import type { Division, GalleryItem, Product } from '@/types/domain';

export default function StoreHomePage() {
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [activeDiv, setActiveDiv] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      productService.listDivisions(),
      productService.listProducts(),
      productService.listGallery(),
    ])
      .then(([d, p, g]) => {
        setDivisions(d.divisions);
        setProducts(p.products);
        setGallery(g.items);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to connect to Express API'))
      .finally(() => setLoading(false));
  }, []);

  const visibleGallery =
    activeDiv === 'ALL' ? gallery : gallery.filter((g) => g.division?.slug === activeDiv);

  return (
    <div>
      {/* Boutique-Industrial Hero */}
      <section className="border-b border-rule bg-obsidian text-stonebase industrial-grid">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:items-center lg:px-8 lg:py-20">
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex items-center rounded-full border border-white/15 bg-white/5 px-3.5 py-1 font-mono text-xs uppercase tracking-wider text-copper">
              Six Print Divisions · One Owned Production Platform
            </div>
            <h1 className="font-display text-4xl font-bold leading-tight text-white sm:text-5xl">
              Configure to the millimeter, design inside print bounds, approve proofs, and ship.
            </h1>
            <p className="max-w-2xl text-base text-stonebase/75 sm:text-lg">
              Transactional web-to-print for Labels &amp; Stickers, Race &amp; Event Numbers, MTB
              Boards, Stamps, Trophies, and Laser-Cut Work — backed by server-side PDF-Lib, Sharp,
              and CSV merge engines.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/products"
                className="inline-flex items-center gap-2 rounded-lg bg-copper-bright px-6 py-3 text-sm font-semibold text-white hover:bg-copper transition-colors"
              >
                Explore 6 Print Divisions <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/pricing"
                className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/5 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
              >
                Instant Price Calculator
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:col-span-5">
            <div className="rounded-xl border border-white/15 bg-white/5 p-5">
              <Printer className="h-5 w-5 text-copper-bright" />
              <div className="mt-3 font-display text-2xl font-bold text-white">6 Divisions</div>
              <p className="mt-1 text-xs text-stonebase/70">Dynamic sizing without duplicate SKUs.</p>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/5 p-5">
              <Layers className="h-5 w-5 text-emerald-400" />
              <div className="mt-3 font-display text-2xl font-bold text-white">Bleed-Locked</div>
              <p className="mt-1 text-xs text-stonebase/70">Fabric.js canvas locked to safe zones.</p>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/5 p-5">
              <FileCheck2 className="h-5 w-5 text-copper" />
              <div className="mt-3 font-display text-2xl font-bold text-white">v1 / v2 Gate</div>
              <p className="mt-1 text-xs text-stonebase/70">Production unlocks strictly after sign-off.</p>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/5 p-5">
              <ShieldCheck className="h-5 w-5 text-emerald-400" />
              <div className="mt-3 font-display text-2xl font-bold text-white">CSV Batch</div>
              <p className="mt-1 text-xs text-stonebase/70">One print-ready file per participant row.</p>
            </div>
          </div>
        </div>
      </section>

      {error && (
        <div className="mx-auto mt-6 max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Backend notice: {error}. Ensure `digital_hero_Backend` is running and `.env` is configured.
          </div>
        </div>
      )}

      {/* Product Hub: Six Equal-Weight Division Tiles */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-mono text-xs uppercase tracking-widest text-forest">
              § 04 · Six Divisions
            </span>
            <h2 className="mt-1 font-display text-3xl font-bold">Equal-weight production divisions</h2>
          </div>
          <Link href="/products" className="inline-flex items-center gap-1.5 text-sm font-semibold text-copper-bright hover:underline">
            All parameterized products <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {loading
            ? Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="h-72 animate-pulse rounded-2xl border border-rule bg-cream" />
              ))
            : divisions.map((div) => (
                <Link
                  key={div.id}
                  href={`/divisions/${div.slug}`}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-rule bg-cream transition-all hover:-translate-y-0.5 hover:border-obsidian hover:shadow-md"
                >
                  <div className="aspect-[16/10] w-full overflow-hidden border-b border-rule bg-obsidian">
                    <img
                      src={div.hero_image_url}
                      alt={div.name}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-lg font-bold">{div.name}</h3>
                        <span className="rounded border border-rule bg-white px-2 py-0.5 font-mono text-[10px] text-obsidian/70">
                          {div.default_dpi} DPI
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm text-obsidian/75">{div.tagline}</p>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-rule pt-3 font-mono text-xs">
                      <span className="text-forest">
                        {div.supports_csv_merge
                          ? 'CSV Merge Supported'
                          : div.supports_laser_layers
                          ? 'Cut + Etch Layers'
                          : div.supports_monochrome_stamp
                          ? 'Monochrome Vector'
                          : `${div.default_bleed_mm}mm Bleed`}
                      </span>
                      <span className="font-sans font-semibold text-copper-bright">Explore →</span>
                    </div>
                  </div>
                </Link>
              ))}
        </div>
      </section>

      {/* Embedded Live Instant Calculator */}
      <section className="border-y border-rule bg-white/60 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <InstantCalculator products={products} />
        </div>
      </section>

      {/* Gallery Organized by Product Family */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-mono text-xs uppercase tracking-widest text-forest">
              § 12 · Real Print Work
            </span>
            <h2 className="mt-1 font-display text-3xl font-bold">Gallery by division</h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveDiv('ALL')}
              className={`rounded-md border px-3 py-1.5 font-mono text-xs ${
                activeDiv === 'ALL' ? 'border-obsidian bg-obsidian text-white' : 'border-rule bg-cream'
              }`}
            >
              All Families
            </button>
            {divisions.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setActiveDiv(d.slug)}
                className={`rounded-md border px-3 py-1.5 font-mono text-xs ${
                  activeDiv === d.slug ? 'border-obsidian bg-obsidian text-white' : 'border-rule bg-cream'
                }`}
              >
                {d.name}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleGallery.map((item) => (
            <div key={item.id} className="overflow-hidden rounded-xl border border-rule bg-cream">
              <div className="aspect-[16/10] bg-obsidian">
                <img src={item.image_url} alt={item.title} className="h-full w-full object-cover" />
              </div>
              <div className="p-4">
                <div className="flex justify-between font-mono text-[11px] text-forest">
                  <span>{item.division?.name}</span>
                  <span>{item.dimensions_label}</span>
                </div>
                <h3 className="mt-1 font-display text-base font-bold">{item.title}</h3>
                <p className="mt-1 text-xs text-obsidian/70">{item.spec_summary}</p>
                <div className="mt-3 flex items-center justify-between border-t border-rule pt-2.5 text-xs">
                  <span className="inline-flex items-center gap-1 text-obsidian/70">
                    <CheckCircle2 className="h-3.5 w-3.5 text-forest" /> {item.material_tag}
                  </span>
                  {item.product?.slug && (
                    <Link
                      href={`/products/${item.product.slug}`}
                      className="font-semibold text-copper-bright hover:underline"
                    >
                      Configure →
                    </Link>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
