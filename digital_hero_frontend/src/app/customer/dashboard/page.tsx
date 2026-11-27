'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, FileCheck2, FileText, Layers, Package, RefreshCw, User } from 'lucide-react';
import { RoleGuard } from '@/components/common/RoleGuard';
import { useAuth } from '@/contexts/AuthContext';
import { useCart } from '@/contexts/CartContext';
import { authService } from '@/services/auth.service';
import { designService } from '@/services/design.service';
import { orderService } from '@/services/order.service';
import { proofService } from '@/services/proof.service';
import { formatCurrency, statusBadgeStyle } from '@/utils/format';

export default function CustomerDashboardPage() {
  return (
    <RoleGuard>
      <CustomerDashboardInner />
    </RoleGuard>
  );
}

function CustomerDashboardInner() {
  const { profile } = useAuth();
  const { store } = useCart();
  const [orders, setOrders] = useState<Array<Record<string, unknown>>>([]);
  const [designs, setDesigns] = useState<Array<Record<string, unknown>>>([]);
  const [proofs, setProofs] = useState<Array<Record<string, unknown>>>([]);
  const [notifications, setNotifications] = useState<
    Array<{ id: string; title: string; message: string; is_read: boolean; created_at: string }>
  >([]);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    Promise.all([
      orderService.listMyOrders().then((r) => setOrders(r.orders)),
      designService.listDesigns().then((r) => setDesigns(r.designs)),
      proofService.listMyProofs().then((r) => setProofs(r.proofs)),
      authService.getNotifications().then((r) => setNotifications(r.notifications)),
    ])
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load dashboard'))
      .finally(() => setLoading(false));
  }, []);

  const handleMarkNotificationRead = async (id: string) => {
    setMarkingId(id);
    setError(null);
    try {
      await authService.markNotificationRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to mark notification as read');
    } finally {
      setMarkingId(null);
    }
  };

  const handleMarkAllRead = async () => {
    const unread = notifications.filter((n) => !n.is_read);
    if (unread.length === 0) return;
    setMarkingId('all');
    setError(null);
    try {
      await Promise.all(unread.map((n) => authService.markNotificationRead(n.id)));
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to mark all notifications as read');
    } finally {
      setMarkingId(null);
    }
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const pendingProofs = proofs.filter((p) => p.status === 'pending_review');

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-rule pb-6">
        <div>
          <span className="font-mono text-xs uppercase text-forest">§ 10 · Customer Dashboard</span>
          <h1 className="mt-1 font-display text-3xl font-bold">
            Welcome, {profile?.full_name || profile?.email}
          </h1>
          <p className="mt-1 font-mono text-xs text-obsidian/65">
            Account Status: {profile?.is_active ? 'Active' : 'Inactive'} · Strict Customer Isolation Enforced
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href="/customer/orders" className="rounded-lg bg-obsidian px-4 py-2 text-xs font-semibold text-white">
            Orders & Checkout
          </Link>
          <Link href="/customer/proofs" className="rounded-lg border border-rule bg-cream px-4 py-2 text-xs font-semibold">
            Proofs ({pendingProofs.length} pending)
          </Link>
          <Link href="/customer/designs" className="rounded-lg border border-rule bg-cream px-4 py-2 text-xs font-semibold">
            Saved Designs ({designs.length})
          </Link>
          <Link href="/customer/invoices" className="rounded-lg border border-rule bg-cream px-4 py-2 text-xs font-semibold">
            Invoices
          </Link>
          <Link href="/customer/profile" className="rounded-lg border border-rule bg-cream px-4 py-2 text-xs font-semibold">
            Profile
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900">
          {error}
        </div>
      )}

      {/* Summary Modules */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/customer/orders" className="rounded-xl border border-rule bg-cream p-5 hover:border-obsidian">
          <Package className="h-5 w-5 text-copper-bright" />
          <div className="mt-3 font-display text-2xl font-bold">{loading ? '—' : orders.length}</div>
          <div className="text-xs text-obsidian/70">Total Orders & Quotes</div>
        </Link>
        <Link href="/customer/proofs" className="rounded-xl border border-rule bg-cream p-5 hover:border-obsidian">
          <FileCheck2 className="h-5 w-5 text-forest" />
          <div className="mt-3 font-display text-2xl font-bold">{loading ? '—' : pendingProofs.length}</div>
          <div className="text-xs text-obsidian/70">Proofs Awaiting Approval</div>
        </Link>
        <Link href="/customer/designs" className="rounded-xl border border-rule bg-cream p-5 hover:border-obsidian">
          <Layers className="h-5 w-5 text-copper" />
          <div className="mt-3 font-display text-2xl font-bold">{loading ? '—' : designs.length}</div>
          <div className="text-xs text-obsidian/70">Saved Reusable Designs</div>
        </Link>
        <Link href="/customer/profile" className="rounded-xl border border-rule bg-cream p-5 hover:border-obsidian">
          <User className="h-5 w-5 text-obsidian" />
          <div className="mt-3 font-display text-lg font-bold truncate">{profile?.company_name || 'Personal Studio'}</div>
          <div className="text-xs text-obsidian/70">Account & Address Settings</div>
        </Link>
      </div>

      {/* Recent Orders with One-Click Reorder */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">Recent Orders</h2>
          <Link href="/customer/orders" className="text-xs font-semibold text-copper-bright hover:underline">
            View all orders →
          </Link>
        </div>
        {loading ? (
          <div className="h-32 animate-pulse rounded-xl border border-rule bg-cream" />
        ) : orders.length === 0 ? (
          <div className="rounded-xl border border-rule bg-cream p-8 text-center text-sm text-obsidian/70">
            No orders yet. <Link href="/products" className="font-semibold text-copper-bright hover:underline">Configure a print product</Link>.
          </div>
        ) : (
          <div className="space-y-3">
            {orders.slice(0, 5).map((o) => (
              <div key={String(o.id)} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-rule bg-cream p-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold">{String(o.order_number)}</span>
                    <span className={`rounded border px-2 py-0.5 font-mono text-[11px] ${statusBadgeStyle(String(o.pipeline_status))}`}>
                      {String(o.pipeline_status)}
                    </span>
                    <span className={`rounded border px-2 py-0.5 font-mono text-[11px] ${statusBadgeStyle(String(o.payment_status))}`}>
                      {String(o.payment_status).toUpperCase()}
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-xs text-obsidian/60">
                    {new Date(String(o.created_at)).toLocaleDateString('en-IN')}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-display text-lg font-bold">
                    {formatCurrency(Number(o.total_gross), store.currency_symbol)}
                  </span>
                  <Link
                    href={`/customer/orders/${String(o.id)}`}
                    className="rounded-md bg-obsidian px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Open
                  </Link>
                  <Link
                    href={`/customer/reorder/${String(o.id)}`}
                    className="inline-flex items-center gap-1 rounded-md border border-copper-bright px-3 py-1.5 text-xs font-semibold text-copper-bright"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Reorder
                  </Link>
                  <Link
                    href="/customer/invoices"
                    className="inline-flex items-center gap-1 rounded-md border border-rule bg-white px-2.5 py-1.5 text-xs"
                  >
                    <FileText className="h-3.5 w-3.5" /> Invoice
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* PRD §10 Dashboard Modules: Saved Design Scores/Configs & Active Proofs */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3 rounded-2xl border border-rule bg-cream p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">Saved Designs (Score & Config)</h2>
            <Link href="/customer/designs" className="text-xs font-semibold text-copper-bright hover:underline">
              All ({designs.length}) →
            </Link>
          </div>
          {loading ? (
            <div className="h-24 animate-pulse rounded-xl bg-white" />
          ) : designs.length === 0 ? (
            <p className="rounded-xl border border-rule bg-white p-4 text-xs text-obsidian/65">
              Save any studio layout to see print-readiness scores and configurations here.
            </p>
          ) : (
            <div className="space-y-2.5">
              {designs.slice(0, 4).map((d) => {
                const cfg = (d.config_snapshot ?? {}) as Record<string, unknown>;
                const prod = d.product as { slug?: string } | null;
                return (
                  <div key={String(d.id)} className="flex items-center justify-between gap-3 rounded-xl border border-rule bg-white p-3.5 text-xs">
                    <div>
                      <div className="font-display font-bold">{String(d.title)}</div>
                      <div className="font-mono text-[11px] text-obsidian/65">
                        {String(cfg.width_mm ?? '—')}×{String(cfg.height_mm ?? '—')}mm · {String(cfg.material_code ?? 'stock')} · Qty {String(cfg.quantity ?? '—')}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 font-mono font-bold text-emerald-900">
                        {String(d.readiness_score)}/100
                      </span>
                      {prod?.slug && (
                        <Link
                          href={`/products/${prod.slug}?designId=${String(d.id)}`}
                          className="rounded bg-obsidian px-2.5 py-1 font-semibold text-white"
                        >
                          Open
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="space-y-3 rounded-2xl border border-rule bg-cream p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">Active Proofs & Version State</h2>
            <Link href="/customer/proofs" className="text-xs font-semibold text-copper-bright hover:underline">
              All ({proofs.length}) →
            </Link>
          </div>
          {loading ? (
            <div className="h-24 animate-pulse rounded-xl bg-white" />
          ) : proofs.length === 0 ? (
            <p className="rounded-xl border border-rule bg-white p-4 text-xs text-obsidian/65">
              No proofs generated yet. Proofs appear here as v1, v2... once you submit an order or quote.
            </p>
          ) : (
            <div className="space-y-2.5">
              {proofs.slice(0, 4).map((p) => {
                const ord = p.order as { id: string; order_number: string } | null;
                const item = p.order_item as { product_name_snapshot: string } | null;
                return (
                  <div key={String(p.id)} className="flex items-center justify-between gap-3 rounded-xl border border-rule bg-white p-3.5 text-xs">
                    <div>
                      <div className="flex items-center gap-2 font-mono">
                        <span className="font-bold">{ord?.order_number}</span>
                        <span>{String(p.version_label)}</span>
                        <span className={`rounded border px-1.5 py-0.5 text-[10px] ${statusBadgeStyle(String(p.status))}`}>
                          {String(p.status)}
                        </span>
                      </div>
                      <div className="mt-0.5 text-obsidian/70">{item?.product_name_snapshot}</div>
                    </div>
                    {ord?.id && (
                      <Link href={`/customer/orders/${ord.id}`} className="rounded border border-obsidian px-2.5 py-1 font-semibold">
                        Review
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <section className="rounded-2xl border border-rule bg-cream p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-mono text-xs uppercase text-forest">
            <Bell className="h-4 w-4" />
            <span>Order &amp; Proof Notifications</span>
            {unreadCount > 0 && (
              <span className="rounded-full bg-copper-bright px-2 py-0.5 text-[10px] font-bold text-white">
                {unreadCount} unread
              </span>
            )}
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              disabled={markingId === 'all'}
              onClick={() => void handleMarkAllRead()}
              className="rounded border border-rule bg-white px-2.5 py-1 font-mono text-[11px] font-semibold hover:border-obsidian disabled:opacity-50"
            >
              {markingId === 'all' ? 'Marking...' : 'Mark All Read'}
            </button>
          )}
        </div>

        {loading ? (
          <div className="h-20 animate-pulse rounded-xl bg-white" />
        ) : notifications.length === 0 ? (
          <p className="rounded-xl border border-rule bg-white p-4 text-xs text-obsidian/65">
            No order or proof notifications yet. Updates appear here when orders clear or proofs change.
          </p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {notifications.slice(0, 6).map((n) => (
              <div
                key={n.id}
                className={`rounded-lg border p-3.5 text-xs flex flex-col justify-between gap-2 ${
                  n.is_read ? 'border-rule bg-white/75 text-obsidian/75' : 'border-forest/40 bg-white shadow-sm'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-obsidian">{n.title}</span>
                    <span className="font-mono text-[10px] text-obsidian/55 shrink-0">
                      {new Date(n.created_at).toLocaleDateString('en-IN')}
                    </span>
                  </div>
                  <p className="mt-1 text-obsidian/75">{n.message}</p>
                </div>
                <div className="flex items-center justify-between border-t border-rule/60 pt-2">
                  <span className="font-mono text-[10px] uppercase text-obsidian/55">
                    {n.is_read ? 'Read' : 'Unread'}
                  </span>
                  {!n.is_read && (
                    <button
                      type="button"
                      disabled={markingId === n.id || markingId === 'all'}
                      onClick={() => void handleMarkNotificationRead(n.id)}
                      className="rounded border border-forest/40 bg-forest/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-forest hover:bg-forest hover:text-white transition-colors disabled:opacity-50"
                    >
                      {markingId === n.id ? 'Updating...' : 'Mark as Read'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
