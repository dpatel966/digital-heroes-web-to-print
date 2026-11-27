'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { RoleGuard } from '@/components/common/RoleGuard';
import { proofService } from '@/services/proof.service';
import { statusBadgeStyle } from '@/utils/format';

export default function CustomerProofsPage() {
  return (
    <RoleGuard>
      <ProofsInner />
    </RoleGuard>
  );
}

function ProofsInner() {
  const [proofs, setProofs] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    proofService
      .listMyProofs()
      .then((r) => setProofs(r.proofs))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load proofs'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <h1 className="font-display text-3xl font-bold">Active Proofs & Version States</h1>
      {error && <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</div>}
      {loading ? (
        <div className="h-32 animate-pulse rounded-xl border border-rule bg-cream" />
      ) : proofs.length === 0 ? (
        <div className="rounded-xl border border-rule bg-cream p-8 text-center text-sm text-obsidian/70">
          No proofs generated yet.{' '}
          <Link href="/products" className="font-semibold text-copper-bright hover:underline">
            Configure and order a print product
          </Link>.
        </div>
      ) : (
        <div className="space-y-3">
          {proofs.map((p) => {
            const order = p.order as { id: string; order_number: string } | null;
            const item = p.order_item as { product_name_snapshot: string; quantity: number } | null;
            return (
              <div key={String(p.id)} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-rule bg-cream p-4">
                <div>
                  <div className="flex items-center gap-2 font-mono text-xs">
                    <span className="font-bold">{order?.order_number}</span>
                    <span>{String(p.version_label)}</span>
                    <span className={`rounded border px-2 py-0.5 ${statusBadgeStyle(String(p.status))}`}>
                      {String(p.status)}
                    </span>
                  </div>
                  <div className="mt-1 font-display font-bold">
                    {item?.product_name_snapshot} · Qty {item?.quantity}
                  </div>
                </div>
                {order?.id && (
                  <Link href={`/customer/orders/${order.id}`} className="rounded-md bg-obsidian px-4 py-2 text-xs font-semibold text-white">
                    Inspect & Respond
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
