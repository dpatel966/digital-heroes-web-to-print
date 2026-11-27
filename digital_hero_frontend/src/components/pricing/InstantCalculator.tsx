'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Calculator, Sparkles } from 'lucide-react';
import { usePricingCalculator } from '@/hooks/usePricingCalculator';
import type { Orientation, Product } from '@/types/domain';
import { formatCurrency } from '@/utils/format';

export function InstantCalculator({
  products,
  loadingProducts = false,
}: {
  products: Product[];
  loadingProducts?: boolean;
}) {
  const [selectedSlug, setSelectedSlug] = useState(products[0]?.slug ?? '');
  const product = products.find((p) => p.slug === selectedSlug) ?? products[0];

  const [widthMm, setWidthMm] = useState(product?.parameters?.default_width_mm ?? 80);
  const [heightMm, setHeightMm] = useState(product?.parameters?.default_height_mm ?? 50);
  const [materialCode, setMaterialCode] = useState(product?.materials[0]?.code ?? '');
  const [finishCode, setFinishCode] = useState(product?.finishes[0]?.code ?? 'none');
  const [orientation, setOrientation] = useState<Orientation>(
    product?.parameters?.supported_orientations[0] ?? 'landscape'
  );
  const [quantity, setQuantity] = useState(
    Math.max(product?.parameters?.min_quantity ?? 25, 100)
  );

  const applyProductDefaults = useCallback((target: Product) => {
    setSelectedSlug(target.slug);
    setWidthMm(target.parameters?.default_width_mm ?? 80);
    setHeightMm(target.parameters?.default_height_mm ?? 50);
    setMaterialCode(target.materials[0]?.code ?? '');
    setFinishCode(target.finishes[0]?.code ?? 'none');
    setOrientation(target.parameters?.supported_orientations[0] ?? 'landscape');
    const minQ = target.parameters?.min_quantity ?? 1;
    const maxQ = target.parameters?.max_quantity ?? 50000;
    setQuantity(Math.min(maxQ, Math.max(minQ, 100)));
  }, []);

  useEffect(() => {
    if (!products.length) return;
    const exists = products.some((p) => p.slug === selectedSlug);
    if (!selectedSlug || !exists) {
      applyProductDefaults(products[0]);
    }
  }, [products, selectedSlug, applyProductDefaults]);

  const handleProductSelect = (slug: string) => {
    const next = products.find((p) => p.slug === slug);
    if (next) applyProductDefaults(next);
  };

  const { breakdown, loading, error } = usePricingCalculator({
    productId: product?.id,
    width_mm: widthMm,
    height_mm: heightMm,
    orientation,
    material_code: materialCode,
    finish_code: finishCode,
    quantity,
  });

  if (loadingProducts) {
    return (
      <div className="rounded-xl border border-rule bg-cream p-6 font-mono text-xs text-obsidian/70">
        Loading live pricing rules...
      </div>
    );
  }

  if (!product) {
    return (
      <div className="rounded-xl border border-rule bg-cream p-6 text-sm text-obsidian/70">
        No configurable products are available yet. Ensure backend catalogue data is seeded.
      </div>
    );
  }

  const params = product.parameters;

  return (
    <div className="rounded-2xl border border-rule bg-cream shadow-sm overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule bg-obsidian px-6 py-4 text-white">
        <div className="flex items-center gap-2.5">
          <Calculator className="h-5 w-5 text-copper-bright" />
          <div>
            <h3 className="font-display text-base font-bold">
              Server-Verified Instant Price Calculator
            </h3>
            <p className="font-mono text-[11px] text-stonebase/70">
              Live backend pricing calculation · Demonstration rates · Tax-inclusive totals
            </p>
          </div>
        </div>
        <span className="rounded border border-white/20 px-2.5 py-1 font-mono text-xs text-copper">
          {product.output_dpi} DPI · {product.base_bleed_mm}mm Bleed
        </span>
      </div>

      <div className="grid gap-8 p-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <div>
            <label htmlFor="calc-product" className="block font-mono text-xs uppercase text-obsidian/70">
              1. Division & Product
            </label>
            <select
              id="calc-product"
              value={product.slug}
              onChange={(e) => handleProductSelect(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-rule bg-white px-3.5 py-2.5 text-sm font-medium"
            >
              {products.map((p) => (
                <option key={p.id} value={p.slug}>
                  {p.division?.name ? `${p.division.name} — ` : ''}
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="calc-width" className="flex justify-between font-mono text-xs text-obsidian/70">
                <span>WIDTH (MM)</span>
                <span>
                  {params?.min_width_mm}–{params?.max_width_mm}
                </span>
              </label>
              <input
                id="calc-width"
                type="number"
                value={widthMm}
                min={params?.min_width_mm}
                max={params?.max_width_mm}
                step={params?.size_step_mm ?? 5}
                onChange={(e) => setWidthMm(Number(e.target.value) || 0)}
                className="mt-1.5 w-full rounded-lg border border-rule bg-white px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label htmlFor="calc-height" className="flex justify-between font-mono text-xs text-obsidian/70">
                <span>HEIGHT (MM)</span>
                <span>
                  {params?.min_height_mm}–{params?.max_height_mm}
                </span>
              </label>
              <input
                id="calc-height"
                type="number"
                value={heightMm}
                min={params?.min_height_mm}
                max={params?.max_height_mm}
                step={params?.size_step_mm ?? 5}
                onChange={(e) => setHeightMm(Number(e.target.value) || 0)}
                className="mt-1.5 w-full rounded-lg border border-rule bg-white px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label htmlFor="calc-orientation" className="block font-mono text-xs uppercase text-obsidian/70">
                ORIENTATION
              </label>
              <select
                id="calc-orientation"
                value={orientation}
                onChange={(e) => setOrientation(e.target.value as Orientation)}
                className="mt-1.5 w-full rounded-lg border border-rule bg-white px-3 py-2.5 text-sm capitalize"
              >
                {(params?.supported_orientations ?? ['landscape']).map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="calc-material" className="block font-mono text-xs uppercase text-obsidian/70">
                Material
              </label>
              <select
                id="calc-material"
                value={materialCode}
                onChange={(e) => setMaterialCode(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-rule bg-white px-3 py-2.5 text-sm"
              >
                {product.materials.map((m) => (
                  <option key={m.code} value={m.code}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="calc-finish" className="block font-mono text-xs uppercase text-obsidian/70">
                Finish
              </label>
              <select
                id="calc-finish"
                value={finishCode}
                onChange={(e) => setFinishCode(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-rule bg-white px-3 py-2.5 text-sm"
              >
                {product.finishes.map((f) => (
                  <option key={f.code} value={f.code}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="calc-qty" className="font-mono text-xs uppercase text-obsidian/70">
                Quantity ({params?.min_quantity ?? 1}–{params?.max_quantity ?? 50000})
              </label>
              <input
                id="calc-qty"
                type="number"
                value={quantity}
                min={params?.min_quantity ?? 1}
                max={params?.max_quantity ?? 50000}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                className="w-28 rounded-md border border-rule bg-white px-2.5 py-1 text-right font-mono text-sm font-semibold"
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {product.volume_discounts.map((v) => (
                <button
                  key={v.min_quantity}
                  type="button"
                  onClick={() => setQuantity(v.min_quantity)}
                  className={`rounded-md border px-2.5 py-1 font-mono text-xs ${
                    quantity === v.min_quantity
                      ? 'border-copper-bright bg-copper-bright/10 text-copper-bright font-semibold'
                      : 'border-rule bg-white'
                  }`}
                >
                  {v.min_quantity}+ ({v.discount_percent}% off)
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-rule bg-white p-6 lg:col-span-5">
          {loading ? (
            <div className="font-mono text-xs text-obsidian/60">Calculating authoritative server price...</div>
          ) : error ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">{error}</div>
          ) : breakdown ? (
            <>
              <div className="space-y-4">
                <div className="flex items-baseline justify-between border-b border-rule pb-4">
                  <div>
                    <span className="font-mono text-xs uppercase text-obsidian/60">
                      Total ({breakdown.tax_label} Incl.)
                    </span>
                    <div className="font-display text-3xl font-bold">
                      {formatCurrency(breakdown.total_gross, breakdown.currency_symbol)}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="font-mono text-xs uppercase text-obsidian/60">Unit</span>
                    <div className="font-mono text-lg font-semibold text-forest">
                      {formatCurrency(breakdown.unit_gross_incl_tax, breakdown.currency_symbol)}
                    </div>
                  </div>
                </div>

                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-obsidian/70">Area</dt>
                    <dd className="font-mono">{breakdown.area_sq_cm} cm²</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-obsidian/70">Volume Discount</dt>
                    <dd className="font-mono font-semibold text-forest">
                      {breakdown.volume_discount_percent}% (
                      {formatCurrency(breakdown.discount_savings, breakdown.currency_symbol)} saved)
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-obsidian/70">Net Subtotal</dt>
                    <dd className="font-mono">
                      {formatCurrency(breakdown.subtotal_net, breakdown.currency_symbol)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-obsidian/70">
                      {breakdown.tax_label} ({breakdown.tax_rate_percent}%)
                    </dt>
                    <dd className="font-mono">
                      {formatCurrency(breakdown.tax_amount, breakdown.currency_symbol)}
                    </dd>
                  </div>
                </dl>

                {breakdown.next_tier && (
                  <div className="flex items-start gap-2 rounded-lg border border-copper/30 bg-copper/10 px-3 py-2.5 text-xs">
                    <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-copper-bright" />
                    <span>
                      Add <strong>{breakdown.next_tier.units_needed}</strong> units (qty{' '}
                      {breakdown.next_tier.min_quantity}) for{' '}
                      <strong>{breakdown.next_tier.discount_percent}% off</strong>.
                    </span>
                  </div>
                )}

                {breakdown.is_demo_pricing && (
                  <p className="font-mono text-[10px] text-obsidian/55">
                    * Demonstration tariff configured in admin pricing rules.
                  </p>
                )}
              </div>

              <Link
                href={`/products/${product.slug}?w=${widthMm}&h=${heightMm}&q=${quantity}&m=${encodeURIComponent(
                  materialCode
                )}&f=${encodeURIComponent(finishCode)}&o=${encodeURIComponent(orientation)}`}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-copper-bright px-5 py-3 text-sm font-semibold text-white hover:bg-copper"
              >
                Configure & Design <ArrowRight className="h-4 w-4" />
              </Link>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
