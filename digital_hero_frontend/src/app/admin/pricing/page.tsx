'use client';

import React, { useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { adminService } from '@/services/admin.service';
import { productService } from '@/services/product.service';
import type { Product, VolumeDiscount } from '@/types/domain';

export default function AdminPricingPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [currencySymbol, setCurrencySymbol] = useState('₹');
  const [baseSetupFee, setBaseSetupFee] = useState(0);
  const [ratePerSqCm, setRatePerSqCm] = useState(0);
  const [minUnitPrice, setMinUnitPrice] = useState(0);
  const [tiers, setTiers] = useState<VolumeDiscount[]>([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectProduct = (prod: Product) => {
    setSelectedId(prod.id);
    setBaseSetupFee(Number(prod.pricing_rule?.base_setup_fee ?? 0));
    setRatePerSqCm(Number(prod.pricing_rule?.base_rate_per_sq_cm ?? 0));
    setMinUnitPrice(Number(prod.pricing_rule?.min_unit_price ?? 0));
    setTiers(
      (prod.volume_discounts ?? []).map((t) => ({
        min_quantity: Number(t.min_quantity),
        discount_percent: Number(t.discount_percent),
      }))
    );
  };

  const load = async (preserveId?: string) => {
    try {
      const [pRes, sRes] = await Promise.all([
        adminService.listAdminProducts(),
        productService.getSettings(),
      ]);
      const list = (pRes.products ?? []) as unknown as Product[];
      setProducts(list);
      setCurrencySymbol(sRes.store.currency_symbol || '₹');
      const target = list.find((p) => p.id === (preserveId || selectedId)) ?? list[0];
      if (target) selectProduct(target);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load pricing rules');
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      await adminService.updatePricing(selectedId, {
        base_setup_fee: Number(baseSetupFee),
        base_rate_per_sq_cm: Number(ratePerSqCm),
        min_unit_price: Number(minUnitPrice),
        volume_discounts: tiers
          .filter((t) => t.min_quantity > 0 && t.discount_percent >= 0)
          .sort((a, b) => a.min_quantity - b.min_quantity),
      });
      setFeedback('Pricing matrix and volume tiers updated.');
      await load(selectedId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save pricing');
    } finally {
      setSaving(false);
    }
  };

  const activeProduct = products.find((p) => p.id === selectedId);

  return (
    <AdminShell title="Pricing Matrix & Volume Tiers" subtitle="Server-authoritative formula calibration and demo-pricing review">
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
        Seeded baselines carry <code className="font-mono">is_demo_pricing = true</code>. Calibrate actual INR shop-floor setup fees, rate/cm², and discount breaks below before going live.
      </div>

      {feedback && <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900">{feedback}</div>}
      {error && <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-900">{error}</div>}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-2 lg:col-span-5">
          {products.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => selectProduct(p)}
              className={`w-full rounded-xl border p-4 text-left transition ${
                p.id === selectedId
                  ? 'border-obsidian bg-obsidian text-white'
                  : 'border-rule bg-cream hover:bg-white'
              }`}
            >
              <div className="flex justify-between font-mono text-[11px] opacity-80">
                <span>{p.division?.name}</span>
                <span>{p.pricing_rule?.is_demo_pricing ? 'DEMO PRICING' : 'LIVE'}</span>
              </div>
              <div className="mt-1 font-display text-sm font-bold">{p.name}</div>
              <div className="mt-1 font-mono text-[11px] opacity-80">
                Setup {currencySymbol}{Number(p.pricing_rule?.base_setup_fee ?? 0).toFixed(2)} · Area {currencySymbol}
                {Number(p.pricing_rule?.base_rate_per_sq_cm ?? 0).toFixed(3)}/cm²
              </div>
            </button>
          ))}
        </div>

        <form onSubmit={handleSave} className="rounded-2xl border border-rule bg-cream p-6 space-y-5 lg:col-span-7 h-fit">
          <div>
            <span className="font-mono text-xs uppercase text-forest">Editing Product Rule</span>
            <h2 className="font-display text-xl font-bold">{activeProduct?.name ?? 'Select a product'}</h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block font-mono text-[11px] text-obsidian/70">Setup Fee ({currencySymbol})</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={baseSetupFee}
                onChange={(e) => setBaseSetupFee(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-rule bg-white px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] text-obsidian/70">Rate / cm² ({currencySymbol})</label>
              <input
                type="number"
                step="0.001"
                min="0"
                value={ratePerSqCm}
                onChange={(e) => setRatePerSqCm(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-rule bg-white px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] text-obsidian/70">Min Unit Price ({currencySymbol})</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={minUnitPrice}
                onChange={(e) => setMinUnitPrice(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-rule bg-white px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>

          <div className="space-y-3 border-t border-rule pt-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold">Volume Discount Tiers</h3>
              <button
                type="button"
                onClick={() => setTiers([...tiers, { min_quantity: 100, discount_percent: 10 }])}
                className="rounded border border-rule bg-white px-3 py-1 font-mono text-xs hover:bg-stone-100"
              >
                + Add Tier
              </button>
            </div>
            {tiers.length === 0 ? (
              <p className="text-xs text-obsidian/60">No volume discount tiers configured.</p>
            ) : (
              <div className="space-y-2">
                {tiers.map((tier, idx) => (
                  <div key={idx} className="grid grid-cols-12 items-center gap-2">
                    <div className="col-span-5">
                      <label className="block font-mono text-[10px] text-obsidian/60">Min Qty</label>
                      <input
                        type="number"
                        min="1"
                        value={tier.min_quantity}
                        onChange={(e) => {
                          const next = [...tiers];
                          next[idx] = { ...tier, min_quantity: Number(e.target.value) };
                          setTiers(next);
                        }}
                        className="w-full rounded border border-rule bg-white px-2.5 py-1.5 font-mono text-xs"
                      />
                    </div>
                    <div className="col-span-5">
                      <label className="block font-mono text-[10px] text-obsidian/60">Discount (%)</label>
                      <input
                        type="number"
                        min="0"
                        max="90"
                        step="0.5"
                        value={tier.discount_percent}
                        onChange={(e) => {
                          const next = [...tiers];
                          next[idx] = { ...tier, discount_percent: Number(e.target.value) };
                          setTiers(next);
                        }}
                        className="w-full rounded border border-rule bg-white px-2.5 py-1.5 font-mono text-xs"
                      />
                    </div>
                    <div className="col-span-2 pt-4 text-right">
                      <button
                        type="button"
                        onClick={() => setTiers(tiers.filter((_, i) => i !== idx))}
                        className="rounded border border-red-200 bg-red-50 px-2 py-1 font-mono text-[10px] text-red-700"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={saving || !selectedId}
            className="w-full rounded-lg bg-copper-bright py-2.5 text-xs font-semibold text-white hover:bg-copper disabled:opacity-50"
          >
            {saving ? 'Saving Pricing Matrix...' : 'Save Pricing & Tiers'}
          </button>
        </form>
      </div>
    </AdminShell>
  );
}
