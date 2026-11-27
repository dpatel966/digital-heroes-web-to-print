'use client';

import React, { useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { adminService } from '@/services/admin.service';
import { productService } from '@/services/product.service';
import type { Division } from '@/types/domain';

interface CategoryRow {
  id: string;
  division_id: string;
  slug: string;
  name: string;
  description: string;
  sort_order: number;
  is_active: boolean;
  division?: { id: string; slug: string; name: string } | null;
}

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [divisionId, setDivisionId] = useState('');
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [sortOrder, setSortOrder] = useState(0);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      const [catRes, divRes] = await Promise.all([
        adminService.listCategories(),
        productService.listDivisions(),
      ]);
      setCategories((catRes.categories ?? []) as unknown as CategoryRow[]);
      setDivisions(divRes.divisions ?? []);
      if (!divisionId && divRes.divisions[0]) {
        setDivisionId(divRes.divisions[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load categories');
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
      await adminService.createCategory({
        division_id: divisionId,
        name: name.trim(),
        slug: slug.trim(),
        description: description.trim(),
        sort_order: sortOrder,
        is_active: true,
      });
      setName('');
      setSlug('');
      setDescription('');
      setFeedback('Category created.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create category');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (row: CategoryRow) => {
    setError(null);
    try {
      await adminService.updateCategory(row.id, { is_active: !row.is_active });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update category');
    }
  };

  return (
    <AdminShell title="Category Management" subtitle="Organize product groups inside each print division">
      {feedback && <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900">{feedback}</div>}
      {error && <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-900">{error}</div>}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-8">
          {categories.length === 0 ? (
            <div className="rounded-xl border border-rule bg-cream p-6 text-xs text-obsidian/70">
              No categories found. Add one from the panel.
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-rule bg-cream">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-rule bg-white font-mono text-[11px] uppercase text-obsidian/70">
                  <tr>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Division</th>
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {categories.map((cat) => (
                    <tr key={cat.id}>
                      <td className="px-4 py-3">
                        <div className="font-display font-bold">{cat.name}</div>
                        <div className="font-mono text-[11px] text-obsidian/60">{cat.slug}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-forest">
                        {cat.division?.name ?? '—'}
                      </td>
                      <td className="px-4 py-3 font-mono">{cat.sort_order}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded border px-2 py-0.5 font-mono text-[10px] ${
                            cat.is_active
                              ? 'border-emerald-300 bg-emerald-100 text-emerald-900'
                              : 'border-stone-300 bg-stone-200 text-stone-700'
                          }`}
                        >
                          {cat.is_active ? 'ACTIVE' : 'HIDDEN'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => void toggleActive(cat)}
                          className="rounded border border-rule bg-white px-2.5 py-1 font-mono text-[11px] hover:bg-stone-100"
                        >
                          {cat.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <form onSubmit={handleCreate} className="rounded-2xl border border-rule bg-cream p-5 space-y-3 lg:col-span-4 h-fit">
          <h2 className="font-display text-base font-bold">Add Category</h2>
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
            <label className="block font-mono text-[11px] text-obsidian/70">Name</label>
            <input
              required
              placeholder="Waterproof Roll Labels"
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
              className="mt-1 w-full rounded-lg border border-rule bg-white px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block font-mono text-[11px] text-obsidian/70">Slug</label>
            <input
              required
              placeholder="waterproof-roll-labels"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="mt-1 w-full rounded-lg border border-rule bg-white px-3 py-2 font-mono text-xs"
            />
          </div>
          <div>
            <label className="block font-mono text-[11px] text-obsidian/70">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-rule bg-white px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block font-mono text-[11px] text-obsidian/70">Sort Order</label>
            <input
              type="number"
              value={sortOrder}
              onChange={(e) => setSortOrder(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-rule bg-white px-3 py-2 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg bg-obsidian py-2 text-xs font-semibold text-white hover:bg-obsidian/90 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Create Category'}
          </button>
        </form>
      </div>
    </AdminShell>
  );
}
