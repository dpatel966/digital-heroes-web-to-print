'use client';

import React, { useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { adminService } from '@/services/admin.service';
import type { Product, Template } from '@/types/domain';

interface TemplateRow extends Template {
  is_active?: boolean;
  product?: { id: string; slug: string; name: string } | null;
}

export default function AdminTemplatesPage() {
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [productId, setProductId] = useState('');
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('/images/templates/label-brand.svg');
  const [trimWidth, setTrimWidth] = useState(210);
  const [trimHeight, setTrimHeight] = useState(148);
  const [bleedMm, setBleedMm] = useState(3);
  const [safeInsetMm, setSafeInsetMm] = useState(5);
  const [csvCols, setCsvCols] = useState('BIB_NUMBER,ATHLETE_NAME,CATEGORY');
  const [primaryKey, setPrimaryKey] = useState('BIB_NUMBER');
  const [primaryLabel, setPrimaryLabel] = useState('Primary Number / Headline');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      const [tRes, pRes] = await Promise.all([
        adminService.listTemplates(),
        adminService.listAdminProducts(),
      ]);
      setTemplates((tRes.templates ?? []) as unknown as TemplateRow[]);
      const prods = (pRes.products ?? []) as unknown as Product[];
      setProducts(prods);
      if (!productId && prods[0]) setProductId(prods[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load templates');
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const csvSchema = csvCols
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);
      await adminService.createTemplate({
        product_id: productId,
        name: name.trim(),
        slug: slug.trim(),
        description: description.trim(),
        thumbnail_url: thumbnailUrl.trim() || '/images/templates/label-brand.svg',
        print_zones: {
          bleed_mm: bleedMm,
          trim_width_mm: trimWidth,
          trim_height_mm: trimHeight,
          safe_inset_mm: safeInsetMm,
          exclusion_zones: [],
        },
        csv_schema: csvSchema,
        is_active: true,
        placeholders: primaryKey.trim()
          ? [
              {
                placeholder_key: primaryKey.trim(),
                label: primaryLabel.trim() || primaryKey.trim(),
                x_mm: safeInsetMm + 5,
                y_mm: Math.round(trimHeight / 3),
                width_mm: Math.max(20, trimWidth - safeInsetMm * 2 - 10),
                height_mm: Math.max(15, Math.round(trimHeight / 3)),
                min_font_size: 10,
                max_font_size: 48,
                shrink_to_fit: true,
                text_align: 'center',
                font_family: 'Space Grotesk',
                color_hex: '#111318',
                sort_order: 1,
              },
            ]
          : [],
      });
      setName('');
      setSlug('');
      setDescription('');
      setFeedback('Template and placeholder bounding rule created.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create template');
    } finally {
      setSaving(false);
    }
  };

  const archiveTemplate = async (tpl: TemplateRow) => {
    setError(null);
    try {
      await adminService.updateTemplate(tpl.id, { is_active: false });
      setFeedback(`Archived template "${tpl.name}".`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update template');
    }
  };

  return (
    <AdminShell title="Template & Variable Data CMS" subtitle="Manage print zones, bleed bounds, CSV schemas, and shrink-to-fit placeholders">
      {feedback && <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900">{feedback}</div>}
      {error && <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-900">{error}</div>}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
          {templates.map((t) => (
            <div key={t.id} className="overflow-hidden rounded-2xl border border-rule bg-cream flex flex-col justify-between">
              <div>
                <img
                  src={t.thumbnail_url || '/images/templates/label-brand.svg'}
                  alt={t.name}
                  className="aspect-[16/10] w-full bg-obsidian object-cover"
                />
                <div className="p-4 space-y-2">
                  <div className="flex justify-between font-mono text-[11px] text-forest">
                    <span>{t.product?.name ?? 'Product Template'}</span>
                    <span>
                      {t.print_zones?.trim_width_mm}×{t.print_zones?.trim_height_mm}mm · {t.print_zones?.bleed_mm}mm bleed
                    </span>
                  </div>
                  <div className="font-display text-base font-bold">{t.name}</div>
                  <p className="text-xs text-obsidian/70">{t.description}</p>
                  {t.csv_schema && t.csv_schema.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {t.csv_schema.map((col) => (
                        <span key={col} className="rounded border border-rule bg-white px-1.5 py-0.5 font-mono text-[10px]">
                          {`{{${col}}}`}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="font-mono text-[11px] text-obsidian/60">
                    Placeholders: {(t.placeholders ?? []).length} fixed print box(es)
                  </div>
                </div>
              </div>
              <div className="border-t border-rule px-4 py-2.5 flex justify-between items-center bg-white/50">
                <span className="font-mono text-[10px] text-obsidian/60">{t.slug}</span>
                <button
                  type="button"
                  onClick={() => void archiveTemplate(t)}
                  className="rounded border border-rule bg-white px-2.5 py-1 font-mono text-[10px] text-red-700 hover:bg-red-50"
                >
                  Deactivate
                </button>
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={handleCreate} className="rounded-2xl border border-rule bg-cream p-5 space-y-3 lg:col-span-4 h-fit">
          <h2 className="font-display text-base font-bold">New Locked-Zone Template</h2>
          <div>
            <label className="block font-mono text-[11px] text-obsidian/70">Target Product</label>
            <select
              required
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-rule bg-white px-3 py-2 text-xs"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <input
            required
            placeholder="Template Name"
            value={name}
            onChange={(e) => {
              const v = e.target.value;
              setName(v);
              setSlug(
                v
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, '-')
                  .replace(/^-|-$/g, '')
              );
            }}
            className="w-full rounded-lg border border-rule bg-white px-3 py-2 text-xs"
          />
          <input
            required
            placeholder="template-slug"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className="w-full rounded-lg border border-rule bg-white px-3 py-2 font-mono text-xs"
          />
          <input
            placeholder="Thumbnail URL (e.g. /images/templates/race-bib.svg)"
            value={thumbnailUrl}
            onChange={(e) => setThumbnailUrl(e.target.value)}
            className="w-full rounded-lg border border-rule bg-white px-3 py-2 font-mono text-xs"
          />
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-mono text-[10px] text-obsidian/70">Trim W (mm)</label>
              <input
                type="number"
                value={trimWidth}
                onChange={(e) => setTrimWidth(Number(e.target.value))}
                className="mt-0.5 w-full rounded border border-rule bg-white px-2.5 py-1.5 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] text-obsidian/70">Trim H (mm)</label>
              <input
                type="number"
                value={trimHeight}
                onChange={(e) => setTrimHeight(Number(e.target.value))}
                className="mt-0.5 w-full rounded border border-rule bg-white px-2.5 py-1.5 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] text-obsidian/70">Bleed (mm)</label>
              <input
                type="number"
                value={bleedMm}
                onChange={(e) => setBleedMm(Number(e.target.value))}
                className="mt-0.5 w-full rounded border border-rule bg-white px-2.5 py-1.5 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] text-obsidian/70">Safe Inset (mm)</label>
              <input
                type="number"
                value={safeInsetMm}
                onChange={(e) => setSafeInsetMm(Number(e.target.value))}
                className="mt-0.5 w-full rounded border border-rule bg-white px-2.5 py-1.5 font-mono text-xs"
              />
            </div>
          </div>
          <div>
            <label className="block font-mono text-[10px] text-obsidian/70">CSV Merge Columns (comma-separated)</label>
            <input
              value={csvCols}
              onChange={(e) => setCsvCols(e.target.value)}
              className="mt-0.5 w-full rounded-lg border border-rule bg-white px-3 py-1.5 font-mono text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              placeholder="Placeholder Key"
              value={primaryKey}
              onChange={(e) => setPrimaryKey(e.target.value)}
              className="rounded border border-rule bg-white px-2.5 py-1.5 font-mono text-xs"
            />
            <input
              placeholder="Placeholder Label"
              value={primaryLabel}
              onChange={(e) => setPrimaryLabel(e.target.value)}
              className="rounded border border-rule bg-white px-2.5 py-1.5 text-xs"
            />
          </div>
          <textarea
            rows={2}
            placeholder="Description..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-rule bg-white px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg bg-obsidian py-2 text-xs font-semibold text-white hover:bg-obsidian/90 disabled:opacity-50"
          >
            {saving ? 'Creating...' : 'Create Template'}
          </button>
        </form>
      </div>
    </AdminShell>
  );
}
