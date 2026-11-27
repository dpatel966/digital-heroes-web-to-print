'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AdminShell } from '@/components/admin/AdminShell';
import { useCart } from '@/contexts/CartContext';
import { adminService } from '@/services/admin.service';
import { formatCurrency } from '@/utils/format';

export default function AdminDashboardPage() {
  const { store } = useCart();
  const [reports, setReports] = useState<{
    totals: Record<string, number>;
    pipeline_counts: Record<string, number>;
    division_throughput: Array<{ slug: string; name: string; jobs: number; units: number; revenue_gross: number }>;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    adminService
      .getReports()
      .then(setReports)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load admin reports'));
  }, []);

  return (
    <AdminShell title="Operations Overview" subtitle="Live pipeline health, revenue, and division throughput">
      {error && (
        <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900">
          {error}
        </div>
      )}

      {reports ? (
        <div className="space-y-8">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-rule bg-cream p-5">
              <div className="font-mono text-xs text-obsidian/60">TOTAL ORDERS</div>
              <div className="mt-1 font-display text-3xl font-bold">{reports.totals.total_orders}</div>
              <div className="font-mono text-xs text-forest">{reports.totals.paid_orders} paid</div>
            </div>
            <div className="rounded-xl border border-rule bg-cream p-5">
              <div className="font-mono text-xs text-obsidian/60">GROSS REVENUE</div>
              <div className="mt-1 font-display text-3xl font-bold">
                {formatCurrency(reports.totals.revenue_gross, store.currency_symbol)}
              </div>
            </div>
            <div className="rounded-xl border border-rule bg-cream p-5">
              <div className="font-mono text-xs text-obsidian/60">TAX COLLECTED</div>
              <div className="mt-1 font-display text-3xl font-bold">
                {formatCurrency(reports.totals.tax_collected, store.currency_symbol)}
              </div>
            </div>
            <div className="rounded-xl border border-rule bg-cream p-5">
              <div className="font-mono text-xs text-obsidian/60">AVG ORDER VALUE</div>
              <div className="mt-1 font-display text-3xl font-bold">
                {formatCurrency(reports.totals.average_order_value, store.currency_symbol)}
              </div>
            </div>
          </div>

          <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
            {Object.entries(reports.pipeline_counts).map(([stage, count]) => (
              <Link
                key={stage}
                href={`/admin/orders?status=${stage}`}
                className="rounded-xl border border-rule bg-white p-4 hover:border-obsidian"
              >
                <div className="font-mono text-[11px] text-obsidian/60">{stage}</div>
                <div className="mt-1 font-display text-2xl font-bold">{count}</div>
              </Link>
            ))}
          </div>

          <div className="rounded-2xl border border-rule bg-white overflow-x-auto">
            <div className="border-b border-rule bg-cream px-5 py-3 font-display font-bold">
              6-Division Throughput
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-rule font-mono text-obsidian/60">
                <tr>
                  <th className="px-5 py-3">Division</th>
                  <th className="px-5 py-3 text-right">Jobs</th>
                  <th className="px-5 py-3 text-right">Units</th>
                  <th className="px-5 py-3 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {reports.division_throughput.map((d) => (
                  <tr key={d.slug} className="border-b border-rule/60">
                    <td className="px-5 py-3 font-semibold">{d.name}</td>
                    <td className="px-5 py-3 text-right font-mono">{d.jobs}</td>
                    <td className="px-5 py-3 text-right font-mono">{d.units.toLocaleString()}</td>
                    <td className="px-5 py-3 text-right font-mono font-semibold">
                      {formatCurrency(d.revenue_gross, store.currency_symbol)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : !error ? (
        <div className="h-48 animate-pulse rounded-2xl border border-rule bg-cream" />
      ) : null}
    </AdminShell>
  );
}
