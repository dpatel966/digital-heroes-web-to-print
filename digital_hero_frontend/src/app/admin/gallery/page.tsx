'use client';

import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { AdminShell } from '@/components/admin/AdminShell';
import { adminService } from '@/services/admin.service';
import { productService } from '@/services/product.service';
import type { Division, GalleryItem, Product } from '@/types/domain';

export default function AdminGalleryPage() {
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [divisionId, setDivisionId] = useState('');
  const [productId, setProductId] = useState('');
  const [title, setTitle] = useState('');
  const [specSummary, setSpecSummary] = useState('');
  const [materialTag, setMaterialTag] = useState('Weatherproof Vinyl');
  const [dimensionsLabel, setDimensionsLabel] = useState('120 × 80 mm');
  const [imageUrl, setImageUrl] = useState('/images/gallery/labels-sample.svg');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      const [gRes, dRes, pRes] = await Promise.all([
        productService.listGallery(),
        productService.listDivisions(),
        adminService.listAdminProducts(),
      ]);
      setItems(gRes.items ?? []);
      setDivisions(dRes.divisions ?? []);
      setProducts((pRes.products ?? []) as unknown as Product[]);
      if (!divisionId && dRes.divisions[0]) setDivisionId(dRes.divisions[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load gallery');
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
      await adminService.createGalleryItem({
        division_id: divisionId,
        product_id: productId || null,
        title: title.trim(),
        spec_summary: specSummary.trim(),
        material_tag: materialTag.trim(),
        dimensions_label: dimensionsLabel.trim(),
        image_url: imageUrl.trim(),
        sort_order: items.length + 1,
        is_featured: true,
      });
      setTitle('');
      setSpecSummary('');
      setFeedback('Gallery showcase item published.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create gallery item');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    try {
      await adminService.deleteGalleryItem(id);
      setFeedback('Gallery item removed.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete gallery item');
    }
  };

  return (
    <AdminShell title="Portfolio Gallery CMS" subtitle="Publish real print samples tagged by division, material, and product spec">
      {feedback && <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900">{feedback}</div>}
      {error && <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-900">{error}</div>}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
          {items.map((item) => (
            <div key={item.id} className="overflow-hidden rounded-2xl border border-rule bg-cream flex flex-col justify-between">
              <div>
                <img src={item.image_url} alt={item.title} className="aspect-[16/10] w-full bg-obsidian object-cover" />
                <div className="p-4 space-y-1">
                  <div className="flex justify-between font-mono text-[11px] text-forest">
                    <span>{item.division?.name}</span>
                    <span>{item.dimensions_label}</span>
                  </div>
                  <div className="font-display text-base font-bold">{item.title}</div>
                  <p className="text-xs text-obsidian/70">{item.spec_summary}</p>
                  <div className="font-mono text-[10px] text-obsidian/60">{item.material_tag}</div>
                </div>
              </div>
              <div className="border-t border-rule px-4 py-2 flex justify-between items-center bg-white/50">
                <span className="font-mono text-[11px] text-obsidian/70">
                  {item.product?.name ?? 'General Showcase'}
                </span>
                <button
                  type="button"
                  onClick={() => void handleDelete(item.id)}
                  className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2.5 py-1 font-mono text-[10px] text-red-700 hover:bg-red-100"
                >
                  <Trash2 className="h-3 w-3" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={handleCreate} className="rounded-2xl border border-rule bg-cream p-5 space-y-3 lg:col-span-4 h-fit">
          <h2 className="font-display text-base font-bold">Add Showcase Entry</h2>
          <div>
            <label className="block font-mono text-[11px] text-obsidian/70">Division</label>
            <select
              required
              value={divisionId}
              onChange={(e) => setDivisionId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-rule bg-white px-3 py-2 text-xs"
            >
              {divisions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-mono text-[11px] text-obsidian/70">Linked Product (Optional)</label>
            <select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-rule bg-white px-3 py-2 text-xs"
            >
              <option value="">None</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <input
            required
            placeholder="Showcase Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-lg border border-rule bg-white px-3 py-2 text-xs"
          />
          <textarea
            rows={2}
            placeholder="Production Spec Summary"
            value={specSummary}
            onChange={(e) => setSpecSummary(e.target.value)}
            className="w-full rounded-lg border border-rule bg-white px-3 py-2 text-xs"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              placeholder="Material Tag"
              value={materialTag}
              onChange={(e) => setMaterialTag(e.target.value)}
              className="rounded-lg border border-rule bg-white px-3 py-2 text-xs"
            />
            <input
              placeholder="Dimensions Label"
              value={dimensionsLabel}
              onChange={(e) => setDimensionsLabel(e.target.value)}
              className="rounded-lg border border-rule bg-white px-3 py-2 font-mono text-xs"
            />
          </div>
          <input
            required
            placeholder="Image URL"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            className="w-full rounded-lg border border-rule bg-white px-3 py-2 font-mono text-xs"
          />
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg bg-obsidian py-2 text-xs font-semibold text-white hover:bg-obsidian/90 disabled:opacity-50"
          >
            {saving ? 'Publishing...' : 'Publish Gallery Item'}
          </button>
        </form>
      </div>
    </AdminShell>
  );
}
