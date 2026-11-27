'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { CreditCard, RefreshCw, ShoppingBag, Trash2 } from 'lucide-react';
import { RoleGuard } from '@/components/common/RoleGuard';
import { useAuth } from '@/contexts/AuthContext';
import { useCart } from '@/contexts/CartContext';
import { checkoutAddressSchema, type CheckoutAddressValues } from '@/lib/validators';
import { orderService } from '@/services/order.service';
import { formatCurrency, statusBadgeStyle } from '@/utils/format';

export default function CustomerOrdersAndCheckoutPage() {
  return (
    <RoleGuard>
      <OrdersAndCheckoutInner />
    </RoleGuard>
  );
}

function OrdersAndCheckoutInner() {
  const { profile } = useAuth();
  const { items, store, tax, totals, removeItem, clearCart } = useCart();
  const router = useRouter();
  const [orders, setOrders] = useState<Array<Record<string, unknown>>>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CheckoutAddressValues>({
    resolver: zodResolver(checkoutAddressSchema),
    defaultValues: { country: 'India' },
  });

  useEffect(() => {
    setLoadingOrders(true);
    orderService
      .listMyOrders()
      .then((r) => setOrders(r.orders))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load order history'))
      .finally(() => setLoadingOrders(false));
  }, []);

  useEffect(() => {
    if (profile) {
      reset({
        name: profile.default_shipping_address?.name || profile.full_name || '',
        phone: profile.default_shipping_address?.phone || profile.phone || '',
        line1: profile.default_shipping_address?.line1 || '',
        city: profile.default_shipping_address?.city || '',
        state: profile.default_shipping_address?.state || '',
        postal_code: profile.default_shipping_address?.postal_code || '',
        country: 'India',
        customer_notes: '',
      });
    }
  }, [profile, reset]);

  const onCheckout = async (values: CheckoutAddressValues) => {
    if (items.length === 0) return;
    setError(null);
    try {
      const addr = {
        name: values.name,
        phone: values.phone,
        line1: values.line1,
        city: values.city,
        state: values.state,
        postal_code: values.postal_code,
        country: values.country,
      };
      const created = await orderService.createOrder({
        items: items.map((i) => ({
          product_id: i.product.id,
          template_id: i.template_id,
          uploaded_artwork_id: i.uploaded_artwork_id,
          csv_upload_id: i.csv_upload_id,
          design_mode: i.design_mode,
          width_mm: i.width_mm,
          height_mm: i.height_mm,
          orientation: i.orientation,
          material_code: i.material_code,
          finish_code: i.finish_code,
          quantity: i.quantity,
          design_payload: i.design_payload,
        })),
        shipping_address: addr,
        billing_address: addr,
        customer_notes: values.customer_notes,
        save_designs: true,
      });

      const checkout = await orderService.checkoutOrder(created.order.id);
      clearCart();
      if (checkout.checkoutUrl) {
        window.location.href = checkout.checkoutUrl;
        return;
      }
      router.push(`/customer/orders/${created.order.id}?payment=success`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
      <h1 className="font-display text-3xl font-bold">Cart Checkout & Order History</h1>
      {error && <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</div>}

      {items.length > 0 ? (
        <section className="grid gap-6 rounded-2xl border-2 border-obsidian bg-cream p-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <h2 className="font-display text-xl font-bold">Active Cart ({items.length})</h2>
            {items.map((it) => (
              <div key={it.id} className="flex items-center justify-between rounded-xl border border-rule bg-white p-4">
                <div>
                  <div className="font-display font-bold">{it.product.name}</div>
                  <div className="font-mono text-xs text-obsidian/70">
                    {it.width_mm}×{it.height_mm}mm · {it.material_code} · Qty {it.quantity}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono font-bold">
                    {formatCurrency(it.breakdown.total_gross, store.currency_symbol)}
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove ${it.product.name}`}
                    onClick={() => removeItem(it.id)}
                    className="text-red-700 p-1"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}

            <form id="checkout-form" onSubmit={handleSubmit(onCheckout)} className="grid gap-3 sm:grid-cols-2 pt-2">
              <div>
                <input placeholder="Recipient Name" {...register('name')} className="w-full rounded-lg border border-rule bg-white px-3 py-2 text-sm" />
                {errors.name && <p className="mt-1 text-xs text-red-700">{errors.name.message}</p>}
              </div>
              <div>
                <input placeholder="Phone" {...register('phone')} className="w-full rounded-lg border border-rule bg-white px-3 py-2 text-sm" />
                {errors.phone && <p className="mt-1 text-xs text-red-700">{errors.phone.message}</p>}
              </div>
              <div className="sm:col-span-2">
                <input placeholder="Street Address" {...register('line1')} className="w-full rounded-lg border border-rule bg-white px-3 py-2 text-sm" />
                {errors.line1 && <p className="mt-1 text-xs text-red-700">{errors.line1.message}</p>}
              </div>
              <div>
                <input placeholder="City" {...register('city')} className="w-full rounded-lg border border-rule bg-white px-3 py-2 text-sm" />
                {errors.city && <p className="mt-1 text-xs text-red-700">{errors.city.message}</p>}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <input placeholder="State" {...register('state')} className="w-full rounded-lg border border-rule bg-white px-3 py-2 text-sm" />
                  {errors.state && <p className="mt-1 text-xs text-red-700">{errors.state.message}</p>}
                </div>
                <div>
                  <input placeholder="PIN Code" {...register('postal_code')} className="w-full rounded-lg border border-rule bg-white px-3 py-2 font-mono text-sm" />
                  {errors.postal_code && <p className="mt-1 text-xs text-red-700">{errors.postal_code.message}</p>}
                </div>
              </div>
              <div className="sm:col-span-2">
                <textarea
                  rows={2}
                  placeholder="Optional delivery or pre-press notes..."
                  {...register('customer_notes')}
                  className="w-full rounded-lg border border-rule bg-white px-3 py-2 text-xs"
                />
              </div>
            </form>
          </div>

          <div className="rounded-xl border border-rule bg-white p-5 space-y-4 lg:col-span-5 h-fit">
            <h3 className="font-display text-lg font-bold">Checkout Summary</h3>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt>Net Subtotal</dt>
                <dd className="font-mono">{formatCurrency(totals.subtotalNet, store.currency_symbol)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>{tax.tax_label} ({tax.rate_percent}%)</dt>
                <dd className="font-mono">{formatCurrency(totals.taxAmount, store.currency_symbol)}</dd>
              </div>
              <div className="flex justify-between border-t border-rule pt-2 font-bold text-lg">
                <dt>Total Payable</dt>
                <dd>{formatCurrency(totals.totalGross, store.currency_symbol)}</dd>
              </div>
            </dl>
            <button
              type="submit"
              form="checkout-form"
              disabled={isSubmitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-copper-bright px-5 py-3 text-sm font-semibold text-white hover:bg-copper disabled:opacity-50"
            >
              <CreditCard className="h-4 w-4" />
              {isSubmitting ? 'Creating Order & Proof v1...' : 'Place Order & Pay'}
            </button>
          </div>
        </section>
      ) : (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-dashed border-rule bg-cream p-6">
          <div className="flex items-center gap-3">
            <ShoppingBag className="h-5 w-5 text-copper-bright" />
            <div>
              <div className="font-display font-bold">Your active cart is empty</div>
              <p className="text-xs text-obsidian/70">Configure dimensions, substrate, and artwork for any division to checkout.</p>
            </div>
          </div>
          <Link href="/products" className="rounded-lg bg-obsidian px-4 py-2 text-xs font-semibold text-white">
            Browse Printable Divisions
          </Link>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">Past Orders</h2>
        {loadingOrders ? (
          <div className="h-32 animate-pulse rounded-xl border border-rule bg-cream" />
        ) : orders.length === 0 ? (
          <div className="rounded-xl border border-rule bg-cream p-8 text-center text-sm text-obsidian/70">
            No orders placed yet.
          </div>
        ) : (
          orders.map((o) => (
            <div key={String(o.id)} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-rule bg-cream p-5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold">{String(o.order_number)}</span>
                  <span className={`rounded border px-2 py-0.5 font-mono text-[11px] ${statusBadgeStyle(String(o.pipeline_status))}`}>
                    {String(o.pipeline_status)}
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
                <Link href={`/customer/orders/${String(o.id)}`} className="rounded-md bg-obsidian px-3.5 py-1.5 text-xs font-semibold text-white">
                  Track & Approve Proof
                </Link>
                <Link href={`/customer/reorder/${String(o.id)}`} className="inline-flex items-center gap-1 rounded-md border border-copper-bright px-3 py-1.5 text-xs font-semibold text-copper-bright">
                  <RefreshCw className="h-3.5 w-3.5" /> Reorder
                </Link>
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
