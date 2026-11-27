'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Archive, Lock, Search, Unlock } from 'lucide-react';
import { AdminShell } from '@/components/admin/AdminShell';
import { PIPELINE_STAGES } from '@/constants/divisions';
import { useCart } from '@/contexts/CartContext';
import { adminService } from '@/services/admin.service';
import { productService } from '@/services/product.service';
import type { Division } from '@/types/domain';
import { formatCurrency, statusBadgeStyle } from '@/utils/format';

function AdminOrdersInner() {
  const search = useSearchParams();
  const { store } = useCart();
  const [orders, setOrders] = useState<Array<Record<string, unknown>>>([]);
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [status, setStatus] = useState(search.get('status') || 'ALL');
  const [division, setDivision] = useState('ALL');
  const [q, setQ] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [archived, setArchived] = useState<'false' | 'true'>('false');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    const params: Record<string, string> = { status, division, archived };
    if (q) params.q = q;
    if (dateFrom) params.dateFrom = dateFrom;
    return adminService
      .listOrders(params)
      .then((r) => setOrders(r.orders))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load orders'))
      .finally(() => setLoading(false));
  }, [status, division, archived, q, dateFrom]);

  useEffect(() => {
    productService.listDivisions().then((r) => setDivisions(r.divisions)).catch(() => {});
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <AdminShell title="Searchable Job Database" subtitle="Filter by status, customer, date, division, and archive state">
      {error && <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</div>}

      <div className="grid gap-3 rounded-xl border border-rule bg-cream p-4 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-obsidian/40" />
          <input
            type="text"
            placeholder="Order #, customer name, email..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="w-full rounded-lg border border-rule bg-white pl-9 pr-3 py-2 text-xs"
          />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border border-rule bg-white px-3 py-2 text-xs">
          <option value="ALL">All Stages</option>
          {PIPELINE_STAGES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select value={division} onChange={(e) => setDivision(e.target.value)} className="rounded-lg border border-rule bg-white px-3 py-2 text-xs">
          <option value="ALL">All 6 Divisions</option>
          {divisions.map((d) => (
            <option key={d.id} value={d.slug}>{d.name}</option>
          ))}
        </select>
        <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="rounded-lg border border-rule bg-white px-2.5 py-2 font-mono text-xs" />
        <button
          type="button"
          onClick={() => setArchived((a) => (a === 'false' ? 'true' : 'false'))}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold ${
            archived === 'true' ? 'border-obsidian bg-obsidian text-white' : 'border-rule bg-white'
          }`}
        >
          <Archive className="h-3.5 w-3.5" />
          {archived === 'true' ? 'Archive' : 'Active Jobs'}
        </button>
      </div>

      {loading ? (
        <div className="h-44 animate-pulse rounded-2xl border border-rule bg-cream" />
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-rule bg-cream p-10 text-center text-sm text-obsidian/70">
          No jobs match the current filter criteria.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-rule bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-rule bg-cream font-mono uppercase text-obsidian/70">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Pipeline</th>
                <th className="px-4 py-3">Production Gate</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((ord) => {
                const cust = ord.customer as { full_name?: string; email?: string } | null;
                return (
                  <tr key={String(ord.id)} className="border-b border-rule/70 hover:bg-stonebase/40">
                    <td className="px-4 py-3 font-mono font-bold">
                      {String(ord.order_number)}
                      <div className="text-[10px] font-normal text-obsidian/60">
                        {new Date(String(ord.created_at)).toLocaleDateString('en-IN')}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium">{cust?.full_name || 'Customer'}</div>
                      <div className="text-[11px] text-obsidian/60">{cust?.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${statusBadgeStyle(String(ord.pipeline_status))}`}>
                        {String(ord.pipeline_status)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {ord.ready_for_production ? (
                        <span className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-900">
                          <Unlock className="h-3 w-3" /> UNLOCKED
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2 py-0.5 font-mono text-[11px] text-amber-900">
                          <Lock className="h-3 w-3" /> LOCKED
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold">
                      {formatCurrency(Number(ord.total_gross), store.currency_symbol)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/orders/${String(ord.id)}`}
                        className="rounded-md bg-obsidian px-3 py-1.5 text-xs font-semibold text-white hover:bg-forest"
                      >
                        Manage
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

export default function AdminOrdersPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-10 font-mono text-xs">Loading orders...</div>}>
      <AdminOrdersInner />
    </Suspense>
  );
}
