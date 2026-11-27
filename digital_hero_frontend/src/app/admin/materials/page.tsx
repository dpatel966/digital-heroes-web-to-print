'use client';

import React, { useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { adminService } from '@/services/admin.service';

interface MaterialRow {
  id: string;
  code: string;
  name: string;
  category_tag: string;
  thickness_mm: number | null;
  price_multiplier: number;
  is_active: boolean;
}

export default function AdminMaterialsPage() {
  const [materials, setMaterials] = useState<MaterialRow[]>([]);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [categoryTag, setCategoryTag] = useState('general');
  const [thicknessMm, setThicknessMm] = useState<string>('0.15');
  const [multiplier, setMultiplier] = useState<string>('1.00');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      const res = await adminService.listMaterials();
      setMaterials((res.materials ?? []) as unknown as MaterialRow[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load materials');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      await adminService.createMaterial({
        code: code.trim().toUpperCase(),
        name: name.trim(),
        category_tag: categoryTag.trim() || 'general',
        thickness_mm: thicknessMm ? Number(thicknessMm) : null,
        price_multiplier: Number(multiplier) || 1,
        is_active: true,
      });
      setCode('');
      setName('');
      setFeedback('Material substrate added.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create material');
    } finally {
      setSaving(false);
    }
  };

  const adjustMultiplier = async (mat: MaterialRow, nextMultiplier: number) => {
    if (!Number.isFinite(nextMultiplier) || nextMultiplier <= 0) return;
    setError(null);
    try {
      await adminService.updateMaterial(mat.id, { price_multiplier: nextMultiplier });
      setFeedback(`Updated multiplier for ${mat.code}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update material');
    }
  };

  const toggleActive = async (mat: MaterialRow) => {
    setError(null);
    try {
      await adminService.updateMaterial(mat.id, { is_active: !mat.is_active });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to toggle material');
    }
  };

  return (
    <AdminShell title="Material & Substrate Library" subtitle="Configure media multipliers and thickness specs across divisions">
      {feedback && <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900">{feedback}</div>}
      {error && <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-900">{error}</div>}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="overflow-hidden rounded-2xl border border-rule bg-cream lg:col-span-8">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-rule bg-white font-mono text-[11px] uppercase text-obsidian/70">
              <tr>
                <th className="px-4 py-3">Substrate</th>
                <th className="px-4 py-3">Tag</th>
                <th className="px-4 py-3">Thickness</th>
                <th className="px-4 py-3">Multiplier</th>
                <th className="px-4 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {materials.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-3">
                    <div className="font-display font-bold">{m.name}</div>
                    <div className="font-mono text-[11px] text-forest">{m.code}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px]">{m.category_tag}</td>
                  <td className="px-4 py-3 font-mono text-[11px]">
                    {m.thickness_mm != null ? `${m.thickness_mm} mm` : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-semibold">{Number(m.price_multiplier).toFixed(2)}×</span>
                      <button
                        type="button"
                        onClick={() => void adjustMultiplier(m, Number((Number(m.price_multiplier) + 0.05).toFixed(2)))}
                        className="rounded border border-rule bg-white px-1.5 py-0.5 font-mono text-[10px] hover:bg-stone-100"
                      >
                        +0.05
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void adjustMultiplier(
                            m,
                            Math.max(0.25, Number((Number(m.price_multiplier) - 0.05).toFixed(2)))
                          )
                        }
                        className="rounded border border-rule bg-white px-1.5 py-0.5 font-mono text-[10px] hover:bg-stone-100"
                      >
                        -0.05
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => void toggleActive(m)}
                      className={`rounded border px-2.5 py-0.5 font-mono text-[10px] ${
                        m.is_active
                          ? 'border-emerald-300 bg-emerald-100 text-emerald-900'
                          : 'border-stone-300 bg-stone-200 text-stone-700'
                      }`}
                    >
                      {m.is_active ? 'ACTIVE' : 'DISABLED'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <form onSubmit={handleCreate} className="rounded-2xl border border-rule bg-cream p-5 space-y-3 lg:col-span-4 h-fit">
          <h2 className="font-display text-base font-bold">Add Substrate Material</h2>
          <div>
            <label className="block font-mono text-[11px] text-obsidian/70">Code</label>
            <input
              required
              placeholder="MAT_VINYL_MATTE"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="mt-1 w-full rounded-lg border border-rule bg-white px-3 py-2 font-mono text-xs"
            />
          </div>
          <div>
            <label className="block font-mono text-[11px] text-obsidian/70">Display Name</label>
            <input
              required
              placeholder="Weatherproof Matte Vinyl"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-rule bg-white px-3 py-2 text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-mono text-[11px] text-obsidian/70">Category Tag</label>
              <input
                value={categoryTag}
                onChange={(e) => setCategoryTag(e.target.value)}
                className="mt-1 w-full rounded-lg border border-rule bg-white px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] text-obsidian/70">Thickness (mm)</label>
              <input
                type="number"
                step="0.01"
                value={thicknessMm}
                onChange={(e) => setThicknessMm(e.target.value)}
                className="mt-1 w-full rounded-lg border border-rule bg-white px-3 py-2 font-mono text-xs"
              />
            </div>
          </div>
          <div>
            <label className="block font-mono text-[11px] text-obsidian/70">Price Multiplier</label>
            <input
              required
              type="number"
              step="0.05"
              min="0.1"
              value={multiplier}
              onChange={(e) => setMultiplier(e.target.value)}
              className="mt-1 w-full rounded-lg border border-rule bg-white px-3 py-2 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg bg-obsidian py-2 text-xs font-semibold text-white hover:bg-obsidian/90 disabled:opacity-50"
          >
            {saving ? 'Adding...' : 'Add Material'}
          </button>
        </form>
      </div>
    </AdminShell>
  );
}
