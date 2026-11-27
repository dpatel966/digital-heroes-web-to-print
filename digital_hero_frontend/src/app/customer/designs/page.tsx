'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Trash2 } from 'lucide-react';
import { RoleGuard } from '@/components/common/RoleGuard';
import { designService } from '@/services/design.service';

export default function CustomerDesignsPage() {
  return (
    <RoleGuard>
      <DesignsInner />
    </RoleGuard>
  );
}

function DesignsInner() {
  const [designs, setDesigns] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    designService
      .listDesigns()
      .then((r) => setDesigns(r.designs))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load saved designs'))
      .finally(() => setLoading(false));
  }, []);

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setError(null);
    try {
      await designService.deleteDesign(id);
      setDesigns((prev) => prev.filter((d) => d.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete design');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <h1 className="font-display text-3xl font-bold">Saved Designs & Print Readiness</h1>
      {error && <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</div>}
      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl border border-rule bg-cream" />
          ))}
        </div>
      ) : designs.length === 0 ? (
        <div className="rounded-2xl border border-rule bg-cream p-10 text-center space-y-3">
          <p className="font-display text-lg font-bold">No saved designs yet</p>
          <p className="text-xs text-obsidian/70">Create or upload artwork in any product configurator to store reusable templates.</p>
          <Link href="/products" className="inline-block rounded-lg bg-obsidian px-4 py-2 text-xs font-semibold text-white">
            Open Designer Studio
          </Link>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {designs.map((d) => {
            const cfg = (d.config_snapshot ?? {}) as Record<string, unknown>;
            const prod = d.product as { id?: string; slug?: string; division?: { name?: string } } | null;
            return (
              <div key={String(d.id)} className="rounded-2xl border border-rule bg-cream p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] uppercase text-forest">
                      {prod?.division?.name || String(d.design_mode)}
                    </span>
                    <h2 className="font-display text-base font-bold">{String(d.title)}</h2>
                  </div>
                  <span className="rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 font-mono text-xs font-bold text-emerald-900">
                    {String(d.readiness_score)}/100
                  </span>
                </div>
                <div className="rounded border border-rule bg-white p-3 font-mono text-xs text-obsidian/75">
                  {String(cfg.width_mm ?? '—')}×{String(cfg.height_mm ?? '—')}mm · {String(cfg.material_code ?? 'custom')} · Qty {String(cfg.quantity ?? '—')}
                </div>
                <div className="flex items-center justify-between pt-2">
                  {prod?.slug && (
                    <Link
                      href={`/products/${prod.slug}?designId=${String(d.id)}&w=${cfg.width_mm ?? ''}&h=${cfg.height_mm ?? ''}&q=${cfg.quantity ?? ''}`}
                      className="text-xs font-semibold text-copper-bright hover:underline"
                    >
                      Reopen & Configure →
                    </Link>
                  )}
                  <button
                    type="button"
                    disabled={deletingId === String(d.id)}
                    aria-label={`Delete ${String(d.title)}`}
                    onClick={() => void handleDelete(String(d.id))}
                    className="text-red-700 p-1 disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
