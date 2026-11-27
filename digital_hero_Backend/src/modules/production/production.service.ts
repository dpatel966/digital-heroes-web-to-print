import { STORAGE_BUCKETS, createSignedDownloadUrl } from '../../config/storage.js';
import { getSupabaseAdmin } from '../../config/supabase.js';
import { runProductionJobWorker } from '../../jobs/production-worker.js';
import { isValidPipelineTransition } from '../../shared/constants/pipeline.js';
import { AppError } from '../../shared/errors/app-error.js';
import type { AuthenticatedActor, PipelineStatus } from '../../shared/types/common.js';
import { notificationsService } from '../notifications/notifications.routes.js';

export const productionService = {
  async listAdminOrders(filters: {
    status?: string;
    division?: string;
    q?: string;
    dateFrom?: string;
    dateTo?: string;
    archived?: string;
  }) {
    const supabase = getSupabaseAdmin();
    let query = supabase
      .from('orders')
      .select(
        `*, customer:profiles!orders_user_id_fkey(id, email, full_name, company_name),
         items:order_items(*, config:order_configurations(*)),
         jobs:production_jobs(*, active_proof:proofs(id, version_label, status))`
      )
      .order('created_at', { ascending: false });

    if (filters.status && filters.status !== 'ALL') {
      query = query.eq('pipeline_status', filters.status);
    }
    if (filters.archived === 'true') query = query.eq('is_archived', true);
    else if (filters.archived === 'false') query = query.eq('is_archived', false);
    if (filters.dateFrom) query = query.gte('created_at', filters.dateFrom);
    if (filters.dateTo) query = query.lte('created_at', `${filters.dateTo}T23:59:59.999Z`);

    const { data, error } = await query;
    if (error) throw new AppError(500, error.message);

    const searchLower = (filters.q ?? '').trim().toLowerCase();
    const filtered = (data ?? []).filter((o) => {
      const items = (o.items ?? []) as Array<{ division_slug: string }>;
      if (filters.division && filters.division !== 'ALL' && !items.some((i) => i.division_slug === filters.division)) {
        return false;
      }
      if (searchLower) {
        const cust = o.customer as { email?: string; full_name?: string; company_name?: string } | null;
        const hay = [o.order_number, cust?.email, cust?.full_name, cust?.company_name]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(searchLower)) return false;
      }
      return true;
    });

    return filtered.map((o) => {
      const jobs = (o.jobs ?? []) as Array<{
        is_unlocked: boolean;
        status: string;
        active_proof?: { status?: string; version_label?: string } | null;
      }>;
      const allUnlocked =
        jobs.length > 0 &&
        jobs.every((j) => j.is_unlocked && j.active_proof?.status === 'approved');
      return {
        ...o,
        ready_for_production: o.payment_status === 'paid' && allUnlocked,
      };
    });
  },

  async getAdminOrderDetail(orderId: string) {
    const supabase = getSupabaseAdmin();
    const { data: order, error } = await supabase
      .from('orders')
      .select('*, customer:profiles!orders_user_id_fkey(*)')
      .eq('id', orderId)
      .single();
    if (error || !order) throw new AppError(404, 'Order not found');

    const [{ data: items }, { data: proofs }, { data: logs }, { data: events }, { data: jobs }] =
      await Promise.all([
        supabase.from('order_items').select('*, config:order_configurations(*)').eq('order_id', order.id),
        supabase.from('proofs').select('*').eq('order_id', order.id).order('version_number', { ascending: false }),
        supabase.from('proof_approval_logs').select('*').eq('order_id', order.id).order('created_at', { ascending: false }),
        supabase.from('pipeline_events').select('*').eq('order_id', order.id).order('created_at', { ascending: false }),
        supabase.from('production_jobs').select('*, files:production_files(*)').eq('order_id', order.id),
      ]);

    const proofsWithUrls = await Promise.all(
      (proofs ?? []).map(async (p) => {
        const [pngUrl, pdfUrl] = await Promise.all([
          createSignedDownloadUrl(STORAGE_BUCKETS.CUSTOMER_ARTWORK, p.proof_png_path, 3600),
          createSignedDownloadUrl(STORAGE_BUCKETS.CUSTOMER_ARTWORK, p.proof_pdf_path, 3600),
        ]);
        return { ...p, preview_url: pngUrl, proof_pdf_url: pdfUrl };
      })
    );

    return {
      order,
      items: items ?? [],
      proofs: proofsWithUrls,
      approval_logs: logs ?? [],
      pipeline_events: events ?? [],
      production_jobs: jobs ?? [],
    };
  },

  async transitionPipelineStatus(
    orderId: string,
    targetStatus: PipelineStatus,
    actor: AuthenticatedActor,
    note?: string,
    internalNotes?: string
  ) {
    const supabase = getSupabaseAdmin();
    const { data: order } = await supabase
      .from('orders')
      .select('*, customer:profiles!orders_user_id_fkey(email), jobs:production_jobs(*)')
      .eq('id', orderId)
      .single();
    if (!order) throw new AppError(404, 'Order not found');

    const currentStatus = order.pipeline_status as PipelineStatus;
    if (!isValidPipelineTransition(currentStatus, targetStatus)) {
      throw new AppError(409, `Invalid pipeline transition from ${currentStatus} to ${targetStatus}`);
    }

    if (targetStatus === 'PRODUCTION' || targetStatus === 'COMPLETED') {
      if (order.payment_status !== 'paid') {
        throw new AppError(409, 'Approval Gate: Payment must clear before entering production.');
      }
      const jobs = (order.jobs ?? []) as Array<{ is_unlocked: boolean }>;
      if (jobs.length === 0 || jobs.some((j) => !j.is_unlocked)) {
        throw new AppError(409, 'Approval Gate: Customer proof approval required before production.');
      }
    }

    const patch: Record<string, unknown> = { pipeline_status: targetStatus };
    if (internalNotes !== undefined) patch.internal_notes = internalNotes;

    const { data: updated, error } = await supabase
      .from('orders')
      .update(patch)
      .eq('id', order.id)
      .select('*')
      .single();
    if (error) throw new AppError(409, error.message);

    await supabase.from('pipeline_events').insert({
      order_id: order.id,
      from_status: currentStatus,
      to_status: targetStatus,
      actor_id: actor.id,
      note: note || `Pipeline transitioned ${currentStatus} -> ${targetStatus}`,
    });

    await supabase.from('audit_logs').insert({
      actor_id: actor.id,
      actor_role: 'admin',
      entity_type: 'order',
      entity_id: order.id,
      action: 'pipeline_transition',
      metadata: { from: currentStatus, to: targetStatus, note },
    });

    const email = (order.customer as { email?: string } | null)?.email;
    if (email) {
      await notificationsService.sendOrderNotification({
        userId: order.user_id,
        orderId: order.id,
        recipientEmail: email,
        eventType: targetStatus === 'COMPLETED' ? 'order_completed' : 'pipeline_updated',
        title: `Order ${order.order_number} -> ${targetStatus}`,
        subject: `Order ${order.order_number} Status Update: ${targetStatus}`,
        message: `Your print job ${order.order_number} has moved to ${targetStatus}.${note ? ` (${note})` : ''}`,
      });
    }

    return updated;
  },

  async getGatedProductionDownloads(orderId: string) {
    const supabase = getSupabaseAdmin();
    const { data: order } = await supabase
      .from('orders')
      .select('id, order_number, payment_status')
      .eq('id', orderId)
      .single();
    if (!order) throw new AppError(404, 'Order not found');
    if (order.payment_status !== 'paid') {
      throw new AppError(403, 'Production Gate Locked: Order payment has not cleared.');
    }

    const { data: jobs } = await supabase
      .from('production_jobs')
      .select('*, active_proof:proofs(status), files:production_files(*)')
      .eq('order_id', order.id);

    if (!jobs || jobs.length === 0) throw new AppError(404, 'No production jobs found');

    for (const job of jobs) {
      const proofStatus = (job.active_proof as { status?: string } | null)?.status;
      if (!job.is_unlocked || proofStatus !== 'approved') {
        throw new AppError(403, 'Approval Gate Locked: Active proof must be approved before downloading print files.');
      }
    }

    const output = [];
    for (const job of jobs) {
      let files = (job.files ?? []) as Array<Record<string, unknown>>;
      if (files.length === 0) {
        await runProductionJobWorker(job.order_item_id);
        const { data: reloaded } = await supabase
          .from('production_files')
          .select('*')
          .eq('production_job_id', job.id);
        files = (reloaded ?? []) as Array<Record<string, unknown>>;
      }

      const signedFiles = await Promise.all(
        files.map(async (f) => ({
          ...f,
          download_url: await createSignedDownloadUrl(
            STORAGE_BUCKETS.PRODUCTION_FILES,
            String(f.storage_path),
            900,
            String(f.file_name)
          ),
        }))
      );

      output.push({
        job_id: job.id,
        order_item_id: job.order_item_id,
        output_directory: job.output_directory,
        files: signedFiles,
      });
    }

    return { order_number: order.order_number, jobs: output };
  },
};
