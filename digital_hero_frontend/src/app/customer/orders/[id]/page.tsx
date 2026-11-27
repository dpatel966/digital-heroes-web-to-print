'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  CheckCircle2,
  CreditCard,
  Download,
  MessageSquareWarning,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { PipelineStepper } from '@/components/common/PipelineStepper';
import { RoleGuard } from '@/components/common/RoleGuard';
import { useCart } from '@/contexts/CartContext';
import { designService } from '@/services/design.service';
import { orderService } from '@/services/order.service';
import { proofService } from '@/services/proof.service';
import type { PipelineStatus } from '@/types/domain';
import { formatCurrency, statusBadgeStyle } from '@/utils/format';

export default function CustomerOrderDetailPage() {
  return (
    <RoleGuard>
      <OrderDetailInner />
    </RoleGuard>
  );
}

function OrderDetailInner() {
  const { id } = useParams<{ id: string }>();
  const { store } = useCart();
  const [detail, setDetail] = useState<{
    order: Record<string, unknown>;
    items: Array<Record<string, unknown>>;
    proofs: Array<Record<string, unknown>>;
    approval_logs: Array<Record<string, unknown>>;
    pipeline_events: Array<Record<string, unknown>>;
    invoice: Record<string, unknown> | null;
  } | null>(null);
  const [comments, setComments] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    const res = await orderService.getMyOrder(id);
    setDetail(res);
  }, [id]);

  useEffect(() => {
    void load().catch((e) => setError(e instanceof Error ? e.message : 'Unable to load order'));
  }, [load]);

  const handleApprove = async (proofId: string) => {
    setBusy(proofId);
    setError(null);
    try {
      await proofService.approveProof(proofId, 'Customer approved proof');
      setNotice('Proof approved. Server-side print files are now unlocked for production.');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Approval failed');
    } finally {
      setBusy(null);
    }
  };

  const handleRequestChanges = async (proofId: string) => {
    const comment = (comments[proofId] || '').trim();
    if (comment.length < 3) {
      setError('Enter revision instructions (at least 3 characters).');
      return;
    }
    setBusy(proofId);
    setError(null);
    try {
      await proofService.requestChanges(proofId, comment);
      setNotice('Change request recorded. Upload a revised file below to create the next proof version.');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Request failed');
    } finally {
      setBusy(null);
    }
  };

  const handleUploadRevision = async (itemId: string, file: File) => {
    if (!detail) return;
    setBusy(itemId);
    setError(null);
    try {
      const up = await designService.uploadArtwork(file);
      await proofService.reviseProof(String(detail.order.id), itemId, {
        uploaded_artwork_id: up.artwork.id,
        notes: `Customer uploaded revised file (${file.name})`,
      });
      setNotice('New proof version generated and awaiting your review.');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Revision upload failed');
    } finally {
      setBusy(null);
    }
  };

  const handlePayNow = async () => {
    if (!detail) return;
    setBusy('pay');
    setError(null);
    try {
      const res = await orderService.checkoutOrder(String(detail.order.id));
      if (res.checkoutUrl) {
        window.location.href = res.checkoutUrl;
        return;
      }
      setNotice('Payment captured and GST invoice generated.');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Payment checkout failed');
    } finally {
      setBusy(null);
    }
  };

  const handleDownloadInvoice = async () => {
    if (!detail) return;
    setBusy('invoice');
    setError(null);
    try {
      const res = await orderService.getInvoice(String(detail.order.id));
      if (res.download_url) window.open(res.download_url, '_blank', 'noopener,noreferrer');
      else setError('Invoice download URL unavailable.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to generate invoice PDF');
    } finally {
      setBusy(null);
    }
  };

  if (!detail) return <div className="mx-auto max-w-6xl px-4 py-12 font-mono text-xs">{error || 'Loading order...'}</div>;

  const { order, items, proofs, approval_logs, pipeline_events } = detail;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-rule pb-5">
        <div>
          <Link href="/customer/orders" className="font-mono text-xs text-forest hover:underline">
            ← All Orders
          </Link>
          <div className="mt-1 flex items-center gap-3">
            <h1 className="font-display text-3xl font-bold">{String(order.order_number)}</h1>
            <span className={`rounded border px-2 py-0.5 font-mono text-xs ${statusBadgeStyle(String(order.payment_status))}`}>
              {String(order.payment_status).toUpperCase()}
            </span>
          </div>
          <p className="mt-1 font-mono text-xs text-obsidian/70">
            Total: {formatCurrency(Number(order.total_gross), store.currency_symbol)} ({String(order.tax_label)} {String(order.tax_rate_percent)}%)
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {order.payment_status !== 'paid' && (
            <button
              type="button"
              disabled={busy === 'pay'}
              onClick={handlePayNow}
              className="inline-flex items-center gap-1.5 rounded-lg bg-copper-bright px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              <CreditCard className="h-4 w-4" />
              {busy === 'pay' ? 'Processing...' : 'Pay Order Now'}
            </button>
          )}
          <button
            type="button"
            disabled={busy === 'invoice'}
            onClick={handleDownloadInvoice}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rule bg-cream px-3.5 py-2 text-xs font-semibold disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            {busy === 'invoice' ? 'Preparing PDF...' : 'Invoice PDF'}
          </button>
          <Link href={`/customer/reorder/${String(order.id)}`} className="inline-flex items-center gap-1.5 rounded-lg bg-obsidian px-3.5 py-2 text-xs font-semibold text-white">
            <RefreshCw className="h-4 w-4" /> Reorder
          </Link>
        </div>
      </div>

      {error && <div className="rounded bg-red-50 p-3 text-sm text-red-900">{error}</div>}
      {notice && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</div>}

      <div className="rounded-2xl border border-rule bg-cream p-5 space-y-3">
        <div className="font-mono text-xs uppercase text-obsidian/60">Live Pipeline</div>
        <PipelineStepper current={String(order.pipeline_status) as PipelineStatus} />
      </div>

      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold">Proofs & Version Control</h2>
        {items.map((item) => {
          const itemProofs = proofs.filter((p) => p.order_item_id === item.id);
          const latest = itemProofs[0];
          const cfg = (Array.isArray(item.config) ? item.config[0] : item.config) as Record<string, unknown> | null;

          return (
            <div key={String(item.id)} className="rounded-2xl border border-rule bg-cream p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3">
                <div>
                  <h3 className="font-display text-lg font-bold">{String(item.product_name_snapshot)}</h3>
                  <div className="font-mono text-xs text-obsidian/70">
                    {String(cfg?.width_mm ?? '')}×{String(cfg?.height_mm ?? '')}mm · {String(cfg?.material_name ?? '')} · Qty {String(item.quantity)}
                  </div>
                </div>
                <span className={`rounded-full border px-3 py-1 font-mono text-xs font-semibold ${statusBadgeStyle(String(latest?.status ?? 'pending_review'))}`}>
                  {latest ? `${String(latest.version_label)}: ${String(latest.status)}` : 'No proof'}
                </span>
              </div>

              {latest && (
                <div className="grid gap-6 lg:grid-cols-12">
                  <div className="rounded-xl border border-rule bg-white p-4 lg:col-span-6 space-y-3">
                    {latest.preview_url ? (
                      <img src={String(latest.preview_url)} alt={String(latest.version_label)} className="max-h-72 w-full rounded border border-rule bg-stonebase object-contain" />
                    ) : null}
                    {latest.proof_pdf_url ? (
                      <a href={String(latest.proof_pdf_url)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest hover:underline">
                        <Download className="h-3.5 w-3.5" /> Open Full Proof PDF ({String(latest.version_label)})
                      </a>
                    ) : null}
                  </div>

                  <div className="space-y-4 lg:col-span-6">
                    {latest.status === 'pending_review' && (
                      <div className="rounded-xl border border-rule bg-white p-4 space-y-4">
                        <button
                          type="button"
                          disabled={busy === latest.id}
                          onClick={() => void handleApprove(String(latest.id))}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-forest px-4 py-2.5 text-sm font-semibold text-white hover:bg-forest-light"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          {busy === latest.id ? 'Unlocking Press Files...' : `Approve Proof ${String(latest.version_label)}`}
                        </button>

                        <div className="border-t border-rule pt-3 space-y-2">
                          <textarea
                            rows={2}
                            placeholder="Describe requested changes before approval..."
                            value={comments[String(latest.id)] || ''}
                            onChange={(e) => setComments({ ...comments, [String(latest.id)]: e.target.value })}
                            className="w-full rounded-lg border border-rule bg-stonebase/40 px-3 py-2 text-xs"
                          />
                          <button
                            type="button"
                            disabled={busy === latest.id}
                            onClick={() => void handleRequestChanges(String(latest.id))}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-900"
                          >
                            <MessageSquareWarning className="h-3.5 w-3.5" /> Request Changes
                          </button>
                        </div>
                      </div>
                    )}

                    {latest.status === 'changes_requested' && (
                      <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3 text-xs">
                        <p className="font-semibold text-amber-950">Upload revised artwork to generate v{Number(latest.version_number) + 1}:</p>
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-obsidian px-4 py-2 font-semibold text-white">
                          <Upload className="h-3.5 w-3.5" />
                          Upload Revised File
                          <input
                            type="file"
                            accept=".pdf,.svg,.ai,.png,.jpg,.jpeg"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) void handleUploadRevision(String(item.id), f);
                            }}
                          />
                        </label>
                      </div>
                    )}

                    <div className="rounded-xl border border-rule bg-white p-4 space-y-2">
                      <div className="font-mono text-xs uppercase text-obsidian/60">Proof Version History</div>
                      {itemProofs.map((p) => (
                        <div key={String(p.id)} className="flex items-center justify-between text-xs border-b border-rule/60 pb-1 last:border-none">
                          <span className="font-mono font-bold">{String(p.version_label)}</span>
                          <span className={`rounded border px-2 py-0.5 text-[11px] ${statusBadgeStyle(String(p.status))}`}>{String(p.status)}</span>
                          <span className="font-mono text-[11px] text-obsidian/60">{new Date(String(p.created_at)).toLocaleString('en-IN')}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-rule bg-cream p-5 space-y-2">
          <h3 className="font-display text-base font-bold">Approval Audit Log</h3>
          {approval_logs.length === 0 ? (
            <p className="text-xs text-obsidian/60">No proof sign-off events recorded yet.</p>
          ) : (
            approval_logs.map((l) => (
              <div key={String(l.id)} className="rounded border border-rule bg-white p-3 text-xs">
                <div className="flex justify-between font-mono text-[11px]">
                  <span className="font-semibold text-forest uppercase">{String(l.action)}</span>
                  <span>{new Date(String(l.created_at)).toLocaleString('en-IN')}</span>
                </div>
                <p className="mt-1 text-obsidian/80">{String(l.notes)}</p>
              </div>
            ))
          )}
        </div>
        <div className="rounded-xl border border-rule bg-cream p-5 space-y-2">
          <h3 className="font-display text-base font-bold">Pipeline Events</h3>
          {pipeline_events.length === 0 ? (
            <p className="text-xs text-obsidian/60">No pipeline transitions recorded yet.</p>
          ) : (
            pipeline_events.map((ev) => (
              <div key={String(ev.id)} className="rounded border border-rule bg-white p-3 text-xs">
                <div className="flex justify-between font-mono text-[11px]">
                  <span className="font-semibold">{ev.from_status ? `${String(ev.from_status)} → ` : ''}{String(ev.to_status)}</span>
                  <span>{new Date(String(ev.created_at)).toLocaleString('en-IN')}</span>
                </div>
                <p className="mt-1 text-obsidian/80">{String(ev.note)}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
