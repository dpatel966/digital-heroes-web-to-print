'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Download } from 'lucide-react';
import { RoleGuard } from '@/components/common/RoleGuard';
import { useCart } from '@/contexts/CartContext';
import { orderService } from '@/services/order.service';
import { formatCurrency } from '@/utils/format';

export default function CustomerInvoicesPage() {
  return (
    <RoleGuard>
      <InvoicesInner />
    </RoleGuard>
  );
}

function InvoicesInner() {
  const { store } = useCart();
  const [invoices, setInvoices] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    orderService
      .listInvoices()
      .then((r) => setInvoices(r.invoices))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load invoices'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <h1 className="font-display text-3xl font-bold">Downloadable Tax Invoices & Receipts</h1>
      {error && <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</div>}
      {loading ? (
        <div className="h-32 animate-pulse rounded-2xl border border-rule bg-cream" />
      ) : invoices.length === 0 ? (
        <div className="rounded-2xl border border-rule bg-cream p-10 text-center text-sm text-obsidian/70">
          No paid invoices issued yet.{' '}
          <Link href="/customer/orders" className="font-semibold text-copper-bright hover:underline">
            View Orders & Checkout
          </Link>.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-rule bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-rule bg-cream font-mono uppercase text-obsidian/70">
              <tr>
                <th className="px-4 py-3">Invoice #</th>
                <th className="px-4 py-3">Order #</th>
                <th className="px-4 py-3">Issued</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">PDF</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv) => {
                const ord = inv.order as { order_number?: string } | null;
                return (
                  <tr key={String(inv.id)} className="border-b border-rule/70">
                    <td className="px-4 py-3 font-mono font-bold">{String(inv.invoice_number)}</td>
                    <td className="px-4 py-3 font-mono">{ord?.order_number}</td>
                    <td className="px-4 py-3 font-mono">{new Date(String(inv.issued_at)).toLocaleDateString('en-IN')}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold">
                      {formatCurrency(Number(inv.total_gross), store.currency_symbol)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {inv.download_url ? (
                        <a
                          href={String(inv.download_url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded border border-forest px-2.5 py-1 font-semibold text-forest"
                        >
                          <Download className="h-3.5 w-3.5" /> PDF
                        </a>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
