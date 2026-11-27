'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import { RoleGuard } from '@/components/common/RoleGuard';
import { orderService } from '@/services/order.service';

export default function CustomerReorderPage() {
  return (
    <RoleGuard>
      <ReorderInner />
    </RoleGuard>
  );
}

function ReorderInner() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [source, setSource] = useState<Record<string, unknown> | null>(null);
  const [loadingSource, setLoadingSource] = useState(true);
  const [qtyOverride, setQtyOverride] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoadingSource(true);
    orderService
      .getMyOrder(id)
      .then((r) => setSource(r.order))
      .catch((e) => setError(e instanceof Error ? e.message : 'Unable to load original order'))
      .finally(() => setLoadingSource(false));
  }, [id]);

  const handleConfirmReorder = async () => {
    if (!id) return;
    setBusy(true);
    setError(null);
    try {
      const q = Number(qtyOverride);
      const res = await orderService.reorder(id, q >= 1 ? q : undefined);
      router.push(`/customer/orders/${res.order.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Reorder failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-14">
      <div className="rounded-2xl border border-rule bg-cream p-7 space-y-5">
        <h1 className="font-display text-2xl font-bold">
          One-Click Reorder {source ? `(${String(source.order_number)})` : ''}
        </h1>
        <p className="text-sm text-obsidian/75">
          Clones your saved artwork, print-zone configuration, and substrate with authoritative live
          volume pricing.
        </p>
        {error && <div className="rounded bg-red-50 p-3 text-xs text-red-900">{error}</div>}
        <div>
          <label className="block font-mono text-xs text-obsidian/70">
            Optional Quantity Override (leave blank to match original)
          </label>
          <input
            type="number"
            min={1}
            placeholder="Original quantity"
            value={qtyOverride}
            onChange={(e) => setQtyOverride(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-rule bg-white px-3 py-2 font-mono text-sm"
          />
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={handleConfirmReorder}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-copper-bright px-5 py-3 text-sm font-semibold text-white hover:bg-copper"
        >
          <RefreshCw className="h-4 w-4" />
          {busy ? 'Cloning Job & Proof v1...' : 'Confirm One-Click Reorder'}
        </button>
      </div>
    </div>
  );
}
