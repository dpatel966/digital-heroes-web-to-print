'use client';

import React, { useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { adminService } from '@/services/admin.service';
import { productService } from '@/services/product.service';
import type { Division } from '@/types/domain';

export default function AdminDivisionsPage() {
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [dpi, setDpi] = useState(300);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    return productService
      .listDivisions()
      .then((r) => setDivisions(r.divisions))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load divisions'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    void load();
  }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      await adminService.createDivision({
        name,
        slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
        tagline,
        default_dpi: dpi,
        sort_order: divisions.length + 1,
      });
      setName('');
      setTagline('');
      setFeedback('Division added without schema rework.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add division');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell title="Print Divisions" subtitle="Extensible division architecture (§14) — add divisions without schema rework">
      {feedback && <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900">{feedback}</div>}
      {error && <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-900">{error}</div>}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="grid gap-3 sm:grid-cols-2 lg:col-span-8">
          {loading ? (
            <div className="col-span-2 h-44 animate-pulse rounded-xl border border-rule bg-cream" />
          ) : divisions.length === 0 ? (
            <div className="col-span-2 rounded-xl border border-rule bg-cream p-6 text-xs text-obsidian/70">
              No print divisions found.
            </div>
          ) : (
            divisions.map((d) => (
              <div key={d.id} className="rounded-xl border border-rule bg-cream p-4">
                <div className="font-mono text-xs text-forest">{d.slug} · {d.default_dpi} DPI</div>
                <div className="mt-1 font-display text-base font-bold">{d.name}</div>
                <p className="mt-1 text-xs text-obsidian/70">{d.tagline}</p>
              </div>
            ))
          )}
        </div>
        <form onSubmit={create} className="rounded-2xl border border-rule bg-cream p-5 space-y-3 lg:col-span-4 h-fit">
          <h2 className="font-display font-bold">Add Division</h2>
          <input required placeholder="Division Name" value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-rule bg-white px-3 py-2 text-xs" />
          <input placeholder="Tagline" value={tagline} onChange={(e) => setTagline(e.target.value)} className="w-full rounded-lg border border-rule bg-white px-3 py-2 text-xs" />
          <input type="number" value={dpi} onChange={(e) => setDpi(Number(e.target.value))} className="w-full rounded-lg border border-rule bg-white px-3 py-2 font-mono text-xs" />
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg bg-obsidian py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            {saving ? 'Adding...' : 'Add Division'}
          </button>
        </form>
      </div>
    </AdminShell>
  );
}
