'use client';

import React, { useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { adminService } from '@/services/admin.service';
import { productService } from '@/services/product.service';
import type { TaxSettings } from '@/types/domain';

export default function AdminSettingsPage() {
  const [businessName, setBusinessName] = useState('Digital Heroes');
  const [supportEmail, setSupportEmail] = useState('print@digitalheroes.in');
  const [currencyCode, setCurrencyCode] = useState('INR');
  const [currencySymbol, setCurrencySymbol] = useState('₹');
  const [defaultTaxCode, setDefaultTaxCode] = useState('IN_GST_18');
  const [taxLabel, setTaxLabel] = useState('GST');
  const [taxRatePercent, setTaxRatePercent] = useState(18);
  const [taxOptions, setTaxOptions] = useState<TaxSettings[]>([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      const res = await productService.getSettings();
      setBusinessName(res.store.business_name);
      setSupportEmail(res.store.support_email);
      setCurrencyCode(res.store.currency_code);
      setCurrencySymbol(res.store.currency_symbol);
      setDefaultTaxCode(res.store.default_tax_code);
      setTaxLabel(res.active_tax.tax_label);
      setTaxRatePercent(Number(res.active_tax.rate_percent));
      setTaxOptions(res.tax_options ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load store settings');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      await adminService.updateSettings({
        business_name: businessName.trim(),
        support_email: supportEmail.trim(),
        currency_code: currencyCode.trim().toUpperCase(),
        currency_symbol: currencySymbol.trim(),
        default_tax_code: defaultTaxCode,
        tax_label: taxLabel.trim(),
        tax_rate_percent: Number(taxRatePercent),
      });
      setFeedback('Store, currency, and tax configuration updated.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell title="Store, Currency & Tax Settings" subtitle="Parameterized localization (INR ₹ / GST 18% default) applied across quotes, checkout, and invoices">
      {feedback && <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900">{feedback}</div>}
      {error && <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-900">{error}</div>}

      <form onSubmit={handleSave} className="max-w-2xl rounded-2xl border border-rule bg-cream p-6 space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block font-mono text-[11px] text-obsidian/70">Business Name</label>
            <input
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-rule bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block font-mono text-[11px] text-obsidian/70">Support / Dispatch Email</label>
            <input
              required
              type="email"
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-rule bg-white px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 border-t border-rule pt-4">
          <div>
            <label className="block font-mono text-[11px] text-obsidian/70">Currency Code (ISO-4217)</label>
            <input
              required
              maxLength={3}
              value={currencyCode}
              onChange={(e) => setCurrencyCode(e.target.value)}
              className="mt-1 w-full rounded-lg border border-rule bg-white px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block font-mono text-[11px] text-obsidian/70">Currency Symbol</label>
            <input
              required
              maxLength={5}
              value={currencySymbol}
              onChange={(e) => setCurrencySymbol(e.target.value)}
              className="mt-1 w-full rounded-lg border border-rule bg-white px-3 py-2 font-mono text-sm"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3 border-t border-rule pt-4">
          <div>
            <label className="block font-mono text-[11px] text-obsidian/70">Active Tax Profile</label>
            {taxOptions.length > 0 ? (
              <select
                value={defaultTaxCode}
                onChange={(e) => {
                  const chosen = taxOptions.find((t) => t.tax_code === e.target.value);
                  setDefaultTaxCode(e.target.value);
                  if (chosen) {
                    setTaxLabel(chosen.tax_label);
                    setTaxRatePercent(Number(chosen.rate_percent));
                  }
                }}
                className="mt-1 w-full rounded-lg border border-rule bg-white px-3 py-2 font-mono text-xs"
              >
                {taxOptions.map((t) => (
                  <option key={t.tax_code} value={t.tax_code}>
                    {t.tax_code} ({t.rate_percent}%)
                  </option>
                ))}
              </select>
            ) : (
              <input
                value={defaultTaxCode}
                onChange={(e) => setDefaultTaxCode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-rule bg-white px-3 py-2 font-mono text-sm"
              />
            )}
          </div>
          <div>
            <label className="block font-mono text-[11px] text-obsidian/70">Tax Label</label>
            <input
              required
              value={taxLabel}
              onChange={(e) => setTaxLabel(e.target.value)}
              className="mt-1 w-full rounded-lg border border-rule bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block font-mono text-[11px] text-obsidian/70">Tax Rate (%)</label>
            <input
              required
              type="number"
              step="0.5"
              min="0"
              max="50"
              value={taxRatePercent}
              onChange={(e) => setTaxRatePercent(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-rule bg-white px-3 py-2 font-mono text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-copper-bright px-6 py-2.5 text-xs font-semibold text-white hover:bg-copper disabled:opacity-50"
        >
          {saving ? 'Updating Settings...' : 'Save Store & Tax Configuration'}
        </button>
      </form>
    </AdminShell>
  );
}
