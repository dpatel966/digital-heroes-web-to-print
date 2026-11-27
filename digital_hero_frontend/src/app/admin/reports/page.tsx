'use client';

import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { AdminShell } from '@/components/admin/AdminShell';
import { adminService } from '@/services/admin.service';
import { productService } from '@/services/product.service';
import { formatCurrency } from '@/utils/format';

interface ReportsData {
  totals: Record<string, number>;
  pipeline_counts: Record<string, number>;
  division_throughput: Array<{
    slug: string;
    name: string;
    jobs: number;
    units: number;
    revenue_gross: number;
  }>;
}

export default function AdminReportsPage() {
  const [reports, setReports] = useState<ReportsData | null>(null);
  const [currencySymbol, setCurrencySymbol] = useState('₹');
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([adminService.getReports(), productService.getSettings()])
      .then(([rep, settings]) => {
        setReports(rep);
        setCurrencySymbol(settings.store.currency_symbol || '₹');
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load reports'));
  }, []);

  const handleXeroExport = async () => {
    setDownloading(true);
    setError(null);
    try {
      const blob = await adminService.downloadXeroCsv();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'digital-heroes-xero-invoices.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xero CSV export failed');
    } finally {
      setDownloading(false);
    }
  };

  const totals = reports?.totals ?? {};
  const maxStageCount = Math.max(1, ...Object.values(reports?.pipeline_counts ?? { QUOTE: 1 }));

  return (
    <AdminShell title="Reports & Xero Accounting Export" subtitle="Live revenue analytics, GST collected, pipeline bottleneck metrics, and Xero CSV generation">
      {error && <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-900">{error}</div>}

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rule bg-cream p-5">
        <div>
          <div className="font-mono text-xs uppercase text-forest">Accounting Integration</div>
          <div className="font-display text-lg font-bold">Xero Multi-Line Invoice CSV Export</div>
          <p className="text-xs text-obsidian/70">
            Generates Xero-compatible invoice import rows from every paid order&apos;s locked `xero_payload`.
          </p>
        </div>
        <button
          type="button"
          onClick={handleXeroExport}
          disabled={downloading}
          className="inline-flex items-center gap-2 rounded-lg bg-obsidian px-4 py-2.5 text-xs font-semibold text-white hover:bg-obsidian/90 disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          {downloading ? 'Exporting CSV...' : 'Download Xero CSV'}
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-rule bg-cream p-4">
          <div className="font-mono text-xs text-obsidian/60">Gross Revenue (Paid)</div>
          <div className="mt-1 font-display text-2xl font-bold">
            {formatCurrency(totals.revenue_gross ?? 0, currencySymbol)}
          </div>
        </div>
        <div className="rounded-xl border border-rule bg-cream p-4">
          <div className="font-mono text-xs text-obsidian/60">Net Revenue · Tax Collected</div>
          <div className="mt-1 font-display text-2xl font-bold">
            {formatCurrency(totals.revenue_net ?? 0, currencySymbol)}
          </div>
          <div className="font-mono text-xs text-obsidian/60">
            Tax: {formatCurrency(totals.tax_collected ?? 0, currencySymbol)}
          </div>
        </div>
        <div className="rounded-xl border border-rule bg-cream p-4">
          <div className="font-mono text-xs text-obsidian/60">Orders (Paid / Total) · AOV</div>
          <div className="mt-1 font-display text-2xl font-bold">
            {totals.paid_orders ?? 0} / {totals.total_orders ?? 0}
          </div>
          <div className="font-mono text-xs text-obsidian/60">
            Avg Order: {formatCurrency(totals.average_order_value ?? 0, currencySymbol)}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-rule bg-cream p-5 space-y-3 lg:col-span-5">
          <h2 className="font-display text-base font-bold">6-Stage Pipeline Distribution</h2>
          <div className="space-y-2.5">
            {Object.entries(reports?.pipeline_counts ?? {}).map(([stage, count]) => (
              <div key={stage} className="space-y-1">
                <div className="flex justify-between font-mono text-xs">
                  <span>{stage}</span>
                  <span className="font-semibold">{count}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white border border-rule">
                  <div
                    className="h-full bg-forest"
                    style={{ width: `${Math.round((count / maxStageCount) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-rule bg-cream lg:col-span-7">
          <div className="border-b border-rule px-5 py-3.5">
            <h2 className="font-display text-base font-bold">Division Throughput & Revenue</h2>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-rule bg-white font-mono text-[11px] uppercase text-obsidian/70">
              <tr>
                <th className="px-4 py-2.5">Division</th>
                <th className="px-4 py-2.5 text-right">Jobs</th>
                <th className="px-4 py-2.5 text-right">Units</th>
                <th className="px-4 py-2.5 text-right">Gross Volume</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {(reports?.division_throughput ?? []).map((row) => (
                <tr key={row.slug}>
                  <td className="px-4 py-3 font-medium">{row.name}</td>
                  <td className="px-4 py-3 text-right font-mono">{row.jobs}</td>
                  <td className="px-4 py-3 text-right font-mono">{row.units}</td>
                  <td className="px-4 py-3 text-right font-mono font-semibold">
                    {formatCurrency(row.revenue_gross, currencySymbol)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}
