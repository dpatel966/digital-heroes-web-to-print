'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Lock, Unlock } from 'lucide-react';
import { AdminShell } from '@/components/admin/AdminShell';
import { adminService } from '@/services/admin.service';
import { statusBadgeStyle } from '@/utils/format';

export default function AdminProductionQueuePage() {
  const [jobs, setJobs] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    adminService
      .getProductionQueue()
      .then((r) => setJobs(r.jobs))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load production queue'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AdminShell title="Production Queue" subtitle="Real-time press readiness, approval gate status, and output directories">
      {error && <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</div>}
      {loading ? (
        <div className="h-44 animate-pulse rounded-2xl border border-rule bg-cream" />
      ) : jobs.length === 0 ? (
        <div className="rounded-2xl border border-rule bg-cream p-10 text-center text-sm text-obsidian/70">
          No jobs queued in production yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-rule bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-rule bg-cream font-mono uppercase text-obsidian/70">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Product & Output Dir</th>
                <th className="px-4 py-3">Proof Gate</th>
                <th className="px-4 py-3">Job Status</th>
                <th className="px-4 py-3 text-right">Files</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((j) => {
                const order = j.order as { order_number?: string } | null;
                const item = j.order_item as { product_name_snapshot?: string; quantity?: number } | null;
                const proof = j.active_proof as { version_label?: string; status?: string } | null;
                return (
                  <tr key={String(j.id)} className="border-b border-rule/70">
                    <td className="px-4 py-3 font-mono font-bold">{order?.order_number}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold">{item?.product_name_snapshot} (×{item?.quantity})</div>
                      <div className="font-mono text-[10px] text-obsidian/60">{String(j.output_directory)}/</div>
                    </td>
                    <td className="px-4 py-3">
                      {j.is_unlocked ? (
                        <span className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] text-emerald-900">
                          <Unlock className="h-3 w-3" /> {proof?.version_label} Approved
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2 py-0.5 font-mono text-[11px] text-amber-900">
                          <Lock className="h-3 w-3" /> {proof?.version_label} ({proof?.status})
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded border px-2 py-0.5 font-mono text-[11px] ${statusBadgeStyle(String(j.status))}`}>
                        {String(j.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link href={`/admin/orders/${String(j.order_id)}`} className="rounded bg-obsidian px-3 py-1.5 text-xs font-semibold text-white">
                        Inspect & Download
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}
