'use client';

import React, { useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { adminService } from '@/services/admin.service';
import { productService } from '@/services/product.service';
import type { Division, Product } from '@/types/domain';

interface ProductFormState {
  division_id: string;
  name: string;
  slug: string;
  summary: string;
  description: string;
  base_bleed_mm: number;
  safe_margin_mm: number;
  output_dpi: number;
  allow_designer: boolean;
  allow_upload: boolean;
  allow_csv_merge: boolean;
  is_active: boolean;
  min_width_mm: number;
  max_width_mm: number;
  min_height_mm: number;
  max_height_mm: number;
  default_width_mm: number;
  default_height_mm: number;
  size_step_mm: number;
  min_quantity: number;
  max_quantity: number;
  allow_custom_dimensions: boolean;
  base_setup_fee: number;
  base_rate_per_sq_cm: number;
  min_unit_price: number;
}

const createDefaultForm = (divisionId = ''): ProductFormState => ({
  division_id: divisionId,
  name: '',
  slug: '',
  summary: '',
  description: '',
  base_bleed_mm: 3,
  safe_margin_mm: 4,
  output_dpi: 300,
  allow_designer: true,
  allow_upload: true,
  allow_csv_merge: false,
  is_active: true,
  min_width_mm: 20,
  max_width_mm: 300,
  min_height_mm: 20,
  max_height_mm: 300,
  default_width_mm: 100,
  default_height_mm: 60,
  size_step_mm: 5,
  min_quantity: 10,
  max_quantity: 10000,
  allow_custom_dimensions: true,
  base_setup_fee: 180,
  base_rate_per_sq_cm: 0.45,
  min_unit_price: 5,
});

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductFormState>(createDefaultForm());
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    return adminService
      .listAdminProducts()
      .then((r) => setProducts(r.products as unknown as Product[]))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load products'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    void load();
    productService
      .listDivisions()
      .then((r) => {
        setDivisions(r.divisions);
        if (r.divisions[0]) {
          setForm((f) => (f.division_id ? f : { ...f, division_id: r.divisions[0].id }));
        }
      })
      .catch(() => {});
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setForm(createDefaultForm(divisions[0]?.id ?? ''));
  };

  const startEdit = (product: Product) => {
    setError(null);
    setMsg(null);
    setEditingId(product.id);
    setForm({
      division_id: product.division_id ?? divisions[0]?.id ?? '',
      name: product.name ?? '',
      slug: product.slug ?? '',
      summary: product.summary ?? '',
      description: product.description ?? '',
      base_bleed_mm: Number(product.base_bleed_mm ?? 3),
      safe_margin_mm: Number(product.safe_margin_mm ?? 4),
      output_dpi: Number(product.output_dpi ?? 300),
      allow_designer: Boolean(product.allow_designer ?? true),
      allow_upload: Boolean(product.allow_upload ?? true),
      allow_csv_merge: Boolean(product.allow_csv_merge ?? false),
      is_active: Boolean(product.is_active ?? true),
      min_width_mm: Number(product.parameters?.min_width_mm ?? 20),
      max_width_mm: Number(product.parameters?.max_width_mm ?? 300),
      min_height_mm: Number(product.parameters?.min_height_mm ?? 20),
      max_height_mm: Number(product.parameters?.max_height_mm ?? 300),
      default_width_mm: Number(product.parameters?.default_width_mm ?? 100),
      default_height_mm: Number(product.parameters?.default_height_mm ?? 60),
      size_step_mm: Number(product.parameters?.size_step_mm ?? 5),
      min_quantity: Number(product.parameters?.min_quantity ?? 10),
      max_quantity: Number(product.parameters?.max_quantity ?? 10000),
      allow_custom_dimensions: Boolean(product.parameters?.allow_custom_dimensions ?? true),
      base_setup_fee: Number(product.pricing_rule?.base_setup_fee ?? 180),
      base_rate_per_sq_cm: Number(product.pricing_rule?.base_rate_per_sq_cm ?? 0.45),
      min_unit_price: Number(product.pricing_rule?.min_unit_price ?? 5),
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMsg(null);

    const payload = {
      division_id: form.division_id,
      name: form.name,
      slug: form.slug,
      summary: form.summary,
      description: form.description,
      base_bleed_mm: form.base_bleed_mm,
      safe_margin_mm: form.safe_margin_mm,
      output_dpi: form.output_dpi,
      allow_designer: form.allow_designer,
      allow_upload: form.allow_upload,
      allow_csv_merge: form.allow_csv_merge,
      is_active: form.is_active,
      parameters: {
        min_width_mm: form.min_width_mm,
        max_width_mm: form.max_width_mm,
        min_height_mm: form.min_height_mm,
        max_height_mm: form.max_height_mm,
        default_width_mm: form.default_width_mm,
        default_height_mm: form.default_height_mm,
        size_step_mm: form.size_step_mm,
        min_quantity: form.min_quantity,
        max_quantity: form.max_quantity,
        allow_custom_dimensions: form.allow_custom_dimensions,
      },
      pricing_rule: {
        base_setup_fee: form.base_setup_fee,
        base_rate_per_sq_cm: form.base_rate_per_sq_cm,
        min_unit_price: form.min_unit_price,
        is_demo_pricing: true,
      },
    };

    try {
      if (editingId) {
        await adminService.updateProduct(editingId, payload);
        setMsg(`Updated product "${form.name}".`);
        resetForm();
      } else {
        await adminService.createProduct(payload);
        setMsg(`Created parameter-driven product "${form.name}".`);
        setForm(createDefaultForm(form.division_id));
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : editingId ? 'Unable to update product' : 'Unable to create product');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell title="Product Catalogue CMS" subtitle="Manage parameter-driven products (dynamic bounds, zero SKU bloat)">
      {msg && <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900">{msg}</div>}
      {error && <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-900">{error}</div>}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          {loading ? (
            <div className="h-44 animate-pulse rounded-xl border border-rule bg-cream" />
          ) : products.length === 0 ? (
            <div className="rounded-xl border border-rule bg-cream p-6 text-xs text-obsidian/70">
              No products found. Create a parameterized product using the form.
            </div>
          ) : (
            products.map((p) => {
              const isSelected = editingId === p.id;
              return (
                <div
                  key={p.id}
                  className={`rounded-xl border p-4 transition-colors ${
                    isSelected ? 'border-copper bg-white ring-1 ring-copper/40' : 'border-rule bg-cream'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-forest">
                    <span>{p.division?.name ?? 'Division'}</span>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                          p.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-700'
                        }`}
                      >
                        {p.is_active ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                      <span>{p.output_dpi} DPI</span>
                    </div>
                  </div>
                  <div className="mt-1 flex items-start justify-between gap-3">
                    <div>
                      <div className="font-display text-base font-bold">{p.name}</div>
                      {p.summary && <p className="mt-0.5 text-xs text-obsidian/70">{p.summary}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => startEdit(p)}
                      className="shrink-0 rounded-lg border border-rule bg-white px-3 py-1.5 text-xs font-semibold text-obsidian hover:border-copper hover:text-copper"
                    >
                      {isSelected ? 'Editing' : 'Edit'}
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs text-obsidian/70">
                    <span>
                      Bounds: {p.parameters?.min_width_mm}–{p.parameters?.max_width_mm} × {p.parameters?.min_height_mm}–
                      {p.parameters?.max_height_mm}mm
                    </span>
                    <span>
                      Setup: ₹{p.pricing_rule?.base_setup_fee ?? 0} · Rate: ₹{p.pricing_rule?.base_rate_per_sq_cm ?? 0}/cm²
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <form onSubmit={handleSubmit} className="rounded-2xl border border-rule bg-cream p-5 space-y-3 lg:col-span-5 h-fit">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold">
              {editingId ? 'Edit Parameterized Product' : 'New Parameterized Product'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded border border-rule bg-white px-2.5 py-1 text-xs font-medium text-obsidian/80 hover:text-obsidian"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-obsidian/70">Division</label>
            <select
              value={form.division_id}
              onChange={(e) => setForm({ ...form, division_id: e.target.value })}
              className="w-full rounded-lg border border-rule bg-white px-3 py-2 text-xs"
            >
              {divisions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <input
            required
            placeholder="Product Name"
            value={form.name}
            onChange={(e) =>
              setForm({
                ...form,
                name: e.target.value,
                slug: editingId
                  ? form.slug
                  : e.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, '-')
                      .replace(/^-|-$/g, ''),
              })
            }
            className="w-full rounded-lg border border-rule bg-white px-3 py-2 text-xs"
          />
          <input
            required
            placeholder="Slug"
            value={form.slug}
            onChange={(e) => setForm({ ...form, slug: e.target.value })}
            className="w-full rounded-lg border border-rule bg-white px-3 py-2 font-mono text-xs"
          />
          <input
            placeholder="Short Summary"
            value={form.summary}
            onChange={(e) => setForm({ ...form, summary: e.target.value })}
            className="w-full rounded-lg border border-rule bg-white px-3 py-2 text-xs"
          />
          <textarea
            rows={2}
            placeholder="Product Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full rounded-lg border border-rule bg-white px-3 py-2 text-xs"
          />

          <div className="grid grid-cols-3 gap-2">
            <label className="text-[11px] text-obsidian/75">
              Setup Fee (₹)
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.base_setup_fee}
                onChange={(e) => setForm({ ...form, base_setup_fee: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-rule bg-white px-2.5 py-1.5 font-mono text-xs text-obsidian"
              />
            </label>
            <label className="text-[11px] text-obsidian/75">
              Rate/cm² (₹)
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.base_rate_per_sq_cm}
                onChange={(e) => setForm({ ...form, base_rate_per_sq_cm: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-rule bg-white px-2.5 py-1.5 font-mono text-xs text-obsidian"
              />
            </label>
            <label className="text-[11px] text-obsidian/75">
              Min Unit (₹)
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.min_unit_price}
                onChange={(e) => setForm({ ...form, min_unit_price: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-rule bg-white px-2.5 py-1.5 font-mono text-xs text-obsidian"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="text-[11px] text-obsidian/75">
              Min Width (mm)
              <input
                type="number"
                min={1}
                value={form.min_width_mm}
                onChange={(e) => setForm({ ...form, min_width_mm: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-rule bg-white px-2.5 py-1.5 font-mono text-xs text-obsidian"
              />
            </label>
            <label className="text-[11px] text-obsidian/75">
              Max Width (mm)
              <input
                type="number"
                min={1}
                value={form.max_width_mm}
                onChange={(e) => setForm({ ...form, max_width_mm: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-rule bg-white px-2.5 py-1.5 font-mono text-xs text-obsidian"
              />
            </label>
            <label className="text-[11px] text-obsidian/75">
              Min Height (mm)
              <input
                type="number"
                min={1}
                value={form.min_height_mm}
                onChange={(e) => setForm({ ...form, min_height_mm: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-rule bg-white px-2.5 py-1.5 font-mono text-xs text-obsidian"
              />
            </label>
            <label className="text-[11px] text-obsidian/75">
              Max Height (mm)
              <input
                type="number"
                min={1}
                value={form.max_height_mm}
                onChange={(e) => setForm({ ...form, max_height_mm: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-rule bg-white px-2.5 py-1.5 font-mono text-xs text-obsidian"
              />
            </label>
            <label className="text-[11px] text-obsidian/75">
              Default W (mm)
              <input
                type="number"
                min={1}
                value={form.default_width_mm}
                onChange={(e) => setForm({ ...form, default_width_mm: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-rule bg-white px-2.5 py-1.5 font-mono text-xs text-obsidian"
              />
            </label>
            <label className="text-[11px] text-obsidian/75">
              Default H (mm)
              <input
                type="number"
                min={1}
                value={form.default_height_mm}
                onChange={(e) => setForm({ ...form, default_height_mm: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-rule bg-white px-2.5 py-1.5 font-mono text-xs text-obsidian"
              />
            </label>
            <label className="text-[11px] text-obsidian/75">
              Min Qty
              <input
                type="number"
                min={1}
                value={form.min_quantity}
                onChange={(e) => setForm({ ...form, min_quantity: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-rule bg-white px-2.5 py-1.5 font-mono text-xs text-obsidian"
              />
            </label>
            <label className="text-[11px] text-obsidian/75">
              Max Qty
              <input
                type="number"
                min={1}
                value={form.max_quantity}
                onChange={(e) => setForm({ ...form, max_quantity: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-rule bg-white px-2.5 py-1.5 font-mono text-xs text-obsidian"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <label className="text-[11px] text-obsidian/75">
              Bleed (mm)
              <input
                type="number"
                min={0}
                step="0.5"
                value={form.base_bleed_mm}
                onChange={(e) => setForm({ ...form, base_bleed_mm: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-rule bg-white px-2.5 py-1.5 font-mono text-xs text-obsidian"
              />
            </label>
            <label className="text-[11px] text-obsidian/75">
              Safe Margin (mm)
              <input
                type="number"
                min={0}
                step="0.5"
                value={form.safe_margin_mm}
                onChange={(e) => setForm({ ...form, safe_margin_mm: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-rule bg-white px-2.5 py-1.5 font-mono text-xs text-obsidian"
              />
            </label>
            <label className="text-[11px] text-obsidian/75">
              DPI
              <input
                type="number"
                min={150}
                step="50"
                value={form.output_dpi}
                onChange={(e) => setForm({ ...form, output_dpi: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-rule bg-white px-2.5 py-1.5 font-mono text-xs text-obsidian"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              />
              Active in storefront
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.allow_designer}
                onChange={(e) => setForm({ ...form, allow_designer: e.target.checked })}
              />
              Allow design editor
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.allow_upload}
                onChange={(e) => setForm({ ...form, allow_upload: e.target.checked })}
              />
              Allow artwork upload
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.allow_csv_merge}
                onChange={(e) => setForm({ ...form, allow_csv_merge: e.target.checked })}
              />
              Enable CSV merge
            </label>
            <label className="col-span-2 flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.allow_custom_dimensions}
                onChange={(e) => setForm({ ...form, allow_custom_dimensions: e.target.checked })}
              />
              Allow custom millimeter dimensions
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg bg-obsidian py-2.5 text-xs font-semibold text-white disabled:opacity-50"
          >
            {saving ? (editingId ? 'Saving Changes...' : 'Creating...') : editingId ? 'Save Product Changes' : 'Create Product'}
          </button>
        </form>
      </div>
    </AdminShell>
  );
}
