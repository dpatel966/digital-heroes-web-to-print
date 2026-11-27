'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Archive, Download, Upload } from 'lucide-react';
import { AdminShell } from '@/components/admin/AdminShell';
import { PipelineStepper } from '@/components/common/PipelineStepper';
import { PIPELINE_STAGES } from '@/constants/divisions';
import { adminService } from '@/services/admin.service';
import { designService } from '@/services/design.service';
import { proofService } from '@/services/proof.service';
import type { PipelineStatus } from '@/types/domain';
import { formatBytes, statusBadgeStyle } from '@/utils/format';

export default function AdminOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<{
    order: Record<string, unknown>;
    items: Array<Record<string, unknown>>;
    proofs: Array<Record<string, unknown>>;
    approval_logs: Array<Record<string, unknown>>;
    pipeline_events: Array<Record<string, unknown>>;
    production_jobs: Array<Record<string, unknown>>;
  } | null>(null);
  const [bundle, setBundle] = useState<{
    order_number: string;
    jobs: Array<{
      job_id: string;
      output_directory: string;
      files: Array<{ file_name: string; file_kind: string; size_bytes: number; download_url: string | null }>;
    }>;
  } | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    const res = await adminService.getOrderDetail(id);
    setDetail(res);
  }, [id]);

  useEffect(() => {
    void load().catch((e) => setError(e instanceof Error ? e.message : 'Unable to load job'));
  }, [load]);

  const handleTransition = async (stage: PipelineStatus) => {
    if (!id) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await adminService.transitionStatus(id, stage, note);
      setNote('');
      setNotice(`Job transitioned to ${stage}.`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Transition blocked');
    } finally {
      setBusy(false);
    }
  };

  const handlePullProduction = async () => {
    if (!id) return;
    setBusy(true);
    setError(null);
    try {
      const res = await adminService.getProductionFiles(id);
      setBundle(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Production files locked');
    } finally {
      setBusy(false);
    }
  };

  const handleAdminUploadProof = async (itemId: string, file: File) => {
    if (!id) return;
    setBusy(true);
    setError(null);
    try {
      const up = await designService.uploadArtwork(file);
      await proofService.reviseProof(id, itemId, {
        uploaded_artwork_id: up.artwork.id,
        notes: `Admin uploaded revised proof (${file.name})`,
      });
      setNotice('Revised proof generated and sent to customer.');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Proof revision upload failed');
    } finally {
      setBusy(false);
    }
  };

  const handleArchive = async () => {
    if (!detail || !id) return;
    setBusy(true);
    setError(null);
    try {
      await adminService.archiveOrder(id, !detail.order.is_archived);
      setNotice(detail.order.is_archived ? 'Order restored from archive.' : 'Order archived.');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to update archive status');
    } finally {
      setBusy(false);
    }
  };

  if (!detail) return <AdminShell title="Order Inspector"><div className="font-mono text-xs">{error || 'Loading...'}</div></AdminShell>;

  const { order, items, proofs, approval_logs } = detail;

  return (
    <AdminShell
      title={`Job ${String(order.order_number)}`}
      subtitle={`Payment: ${String(order.payment_status).toUpperCase()} · Archived: ${order.is_archived ? 'Yes' : 'No'}`}
    >
      {error && <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</div>}
      {notice && <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</div>}

      <div className="flex justify-end">
        <button type="button" onClick={handleArchive} className="inline-flex items-center gap-1.5 rounded-lg border border-rule bg-cream px-3.5 py-2 text-xs font-semibold">
          <Archive className="h-3.5 w-3.5" /> {order.is_archived ? 'Unarchive Order' : 'Archive Completed Job'}
        </button>
      </div>

      <PipelineStepper current={String(order.pipeline_status) as PipelineStatus} />

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-rule bg-cream p-5 space-y-3">
          <h2 className="font-display text-base font-bold">Advance Pipeline</h2>
          <input
            type="text"
            placeholder="Stage note..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full rounded-lg border border-rule bg-white px-3 py-2 text-xs"
          />
          <div className="flex flex-wrap gap-2">
            {PIPELINE_STAGES.map((s) => (
              <button
                key={s}
                type="button"
                disabled={busy || order.pipeline_status === s}
                onClick={() => void handleTransition(s)}
                className={`rounded border px-3 py-1.5 font-mono text-xs font-semibold ${
                  order.pipeline_status === s ? 'border-forest bg-forest text-white' : 'border-rule bg-white'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-rule bg-cream p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold">Production Output (`OrderID_ProductType_Date_Output`)</h2>
            <button
              type="button"
              disabled={busy}
              onClick={handlePullProduction}
              className="inline-flex items-center gap-1.5 rounded-lg bg-copper-bright px-3.5 py-2 text-xs font-semibold text-white"
            >
              <Download className="h-3.5 w-3.5" /> Pull Print Files
            </button>
          </div>

          {bundle && (
            <div className="space-y-3">
              {bundle.jobs.map((job) => (
                <div key={job.job_id} className="rounded-lg border border-rule bg-white p-3 space-y-2">
                  <div className="font-mono text-xs font-bold text-forest">{job.output_directory}/</div>
                  {job.files.map((f) => (
                    <div key={f.file_name} className="flex items-center justify-between text-xs">
                      <div>
                        <span className="font-mono font-semibold">{f.file_name}</span>{' '}
                        <span className="text-obsidian/60">({formatBytes(f.size_bytes)})</span>
                      </div>
                      {f.download_url && (
                        <a href={f.download_url} target="_blank" rel="noopener noreferrer" className="text-forest font-semibold hover:underline">
                          Download
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Proof Review & Version Management */}
      <div className="rounded-2xl border border-rule bg-cream p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold">Proof Review & Revision Dispatch</h2>
          {items[0] && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-obsidian px-3.5 py-2 text-xs font-semibold text-white">
              <Upload className="h-3.5 w-3.5" /> Upload Next Proof Version
              <input
                type="file"
                accept=".pdf,.svg,.ai,.png,.jpg,.jpeg"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleAdminUploadProof(String(items[0].id), f);
                }}
              />
            </label>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {proofs.map((p) => (
            <div key={String(p.id)} className="rounded-xl border border-rule bg-white p-3 space-y-2 text-xs">
              <div className="flex justify-between font-mono">
                <span className="font-bold">{String(p.version_label)}</span>
                <span className={`rounded border px-2 py-0.5 text-[10px] ${statusBadgeStyle(String(p.status))}`}>{String(p.status)}</span>
              </div>
              {p.preview_url ? <img src={String(p.preview_url)} alt={String(p.version_label)} className="h-32 w-full object-contain bg-stonebase rounded" /> : null}
              {p.proof_pdf_url ? <a href={String(p.proof_pdf_url)} target="_blank" rel="noopener noreferrer" className="text-forest font-semibold">Open Proof PDF →</a> : null}
            </div>
          ))}
        </div>

        <div className="space-y-1.5 pt-2">
          <div className="font-mono text-xs uppercase text-obsidian/60">Immutable Approval Audit Log</div>
          {approval_logs.map((l) => (
            <div key={String(l.id)} className="rounded border border-rule bg-white px-3 py-2 text-xs flex justify-between">
              <span><strong>{String(l.action)}</strong> ({String(l.actor_role)}): {String(l.notes)}</span>
              <span className="font-mono text-obsidian/60">{new Date(String(l.created_at)).toLocaleString('en-IN')}</span>
            </div>
          ))}
        </div>
      </div>
    </AdminShell>
  );
}
