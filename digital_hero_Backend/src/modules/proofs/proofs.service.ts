import { getSupabaseAdmin } from '../../config/supabase.js';
import { AppError } from '../../shared/errors/app-error.js';
import type {
  AuthenticatedActor,
  CanvasDesignPayload,
  PlaceholderRule,
  PrintZoneSpec,
} from '../../shared/types/common.js';
import { clampElementToPrintZone } from '../../shared/utils/print-constraints.js';
import { notificationsService } from '../notifications/notifications.routes.js';
import { printEngineService } from '../print-engine/print-engine.service.js';
import { runProductionJobWorker } from '../../jobs/production-worker.js';

export const proofsService = {
  async listCustomerProofs(userId: string) {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('proofs')
      .select('*, order:orders!inner(id, order_number, user_id, pipeline_status), order_item:order_items(product_name_snapshot, quantity)')
      .eq('order.user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw new AppError(500, error.message);
    return data ?? [];
  },

  async approveProof(proofId: string, actor: AuthenticatedActor, comment?: string) {
    const supabase = getSupabaseAdmin();
    const { data: proof, error } = await supabase
      .from('proofs')
      .select('*, order:orders(*, customer:profiles!orders_user_id_fkey(email))')
      .eq('id', proofId)
      .single();

    if (error || !proof) throw new AppError(404, 'Proof not found');
    const order = proof.order as {
      id: string;
      user_id: string;
      order_number: string;
      payment_status: string;
      customer?: { email?: string };
    };

    if (order.user_id !== actor.id && !actor.roles.includes('admin')) {
      throw new AppError(403, 'Forbidden');
    }
    if (proof.status === 'superseded') {
      throw new AppError(409, 'Cannot approve a superseded proof version. Approve the latest version.');
    }
    if (proof.status === 'approved') {
      return { proof, unlocked: true };
    }

    const approvedAt = new Date().toISOString();
    await supabase
      .from('proofs')
      .update({
        status: 'approved',
        approved_by: actor.id,
        approved_at: approvedAt,
      })
      .eq('id', proof.id);

    await supabase.from('proof_approval_logs').insert({
      proof_id: proof.id,
      order_id: order.id,
      order_item_id: proof.order_item_id,
      actor_id: actor.id,
      actor_role: actor.primaryRole === 'admin' ? 'admin' : 'customer',
      action: 'approved',
      notes: comment || `Approved ${proof.version_label}`,
    });

    await supabase
      .from('production_jobs')
      .update({
        active_proof_id: proof.id,
        is_unlocked: true,
        status: 'ready',
        unlocked_at: approvedAt,
      })
      .eq('order_item_id', proof.order_item_id);

    // Compile production PDF, PNG, and optional CSV batch immediately on server
    await runProductionJobWorker(proof.order_item_id);

    if (order.customer?.email) {
      await notificationsService.sendOrderNotification({
        userId: order.user_id,
        orderId: order.id,
        recipientEmail: order.customer.email,
        eventType: 'proof_approved',
        title: `Proof ${proof.version_label} Approved`,
        subject: `Proof ${proof.version_label} Approved — ${order.order_number}`,
        message: `Proof ${proof.version_label} for ${order.order_number} is approved. Print-ready production files are now unlocked.`,
      });
    }

    return { proof_id: proof.id, version_label: proof.version_label, unlocked: true };
  },

  async requestChanges(proofId: string, actor: AuthenticatedActor, comment: string) {
    const supabase = getSupabaseAdmin();
    const { data: proof, error } = await supabase
      .from('proofs')
      .select('*, order:orders(*, customer:profiles!orders_user_id_fkey(email))')
      .eq('id', proofId)
      .single();

    if (error || !proof) throw new AppError(404, 'Proof not found');
    const order = proof.order as {
      id: string;
      user_id: string;
      order_number: string;
      pipeline_status: string;
      customer?: { email?: string };
    };

    if (order.user_id !== actor.id && !actor.roles.includes('admin')) {
      throw new AppError(403, 'Forbidden');
    }
    if (proof.status === 'superseded') {
      throw new AppError(409, 'Cannot request changes on a superseded version.');
    }

    await supabase.from('proofs').update({ status: 'changes_requested' }).eq('id', proof.id);

    await supabase.from('proof_change_requests').insert({
      proof_id: proof.id,
      order_id: order.id,
      requested_by: actor.id,
      comment,
    });

    await supabase
      .from('production_jobs')
      .update({ is_unlocked: false, status: 'locked' })
      .eq('order_item_id', proof.order_item_id);

    await supabase.from('proof_approval_logs').insert({
      proof_id: proof.id,
      order_id: order.id,
      order_item_id: proof.order_item_id,
      actor_id: actor.id,
      actor_role: actor.primaryRole === 'admin' ? 'admin' : 'customer',
      action: 'change_requested',
      notes: comment,
    });

    if (order.pipeline_status === 'PROOF') {
      await supabase.from('orders').update({ pipeline_status: 'ARTWORK' }).eq('id', order.id);
      await supabase.from('pipeline_events').insert({
        order_id: order.id,
        from_status: 'PROOF',
        to_status: 'ARTWORK',
        actor_id: actor.id,
        note: `Changes requested on ${proof.version_label}: ${comment}`,
      });
    }

    if (order.customer?.email) {
      await notificationsService.sendOrderNotification({
        userId: order.user_id,
        orderId: order.id,
        recipientEmail: order.customer.email,
        eventType: 'changes_requested',
        title: `Revision Requested (${proof.version_label})`,
        subject: `Revision Logged for ${order.order_number}`,
        message: `Revision notes recorded on ${proof.version_label}: ${comment}`,
      });
    }

    return { proof_id: proof.id, status: 'changes_requested' };
  },

  async createRevisionVersion(params: {
    orderId: string;
    orderItemId: string;
    actor: AuthenticatedActor;
    designPayload?: Record<string, unknown>;
    uploadedArtworkId?: string | null;
    notes?: string;
  }) {
    const supabase = getSupabaseAdmin();
    const { data: order } = await supabase
      .from('orders')
      .select('*, customer:profiles!orders_user_id_fkey(email)')
      .eq('id', params.orderId)
      .single();
    if (!order) throw new AppError(404, 'Order not found');
    if (order.user_id !== params.actor.id && !params.actor.roles.includes('admin')) {
      throw new AppError(403, 'Forbidden');
    }

    const { data: item } = await supabase
      .from('order_items')
      .select(
        '*, config:order_configurations(*), product:products(*, division:divisions(*)), template:templates(*, placeholders:template_placeholders(*))'
      )
      .eq('id', params.orderItemId)
      .eq('order_id', order.id)
      .single();

    if (!item) throw new AppError(404, 'Order item not found');

    const { data: latest } = await supabase
      .from('proofs')
      .select('id, version_number')
      .eq('order_item_id', item.id)
      .order('version_number', { ascending: false })
      .limit(1)
      .maybeSingle();

    const nextVersion = (latest?.version_number ?? 0) + 1;

    await supabase
      .from('proofs')
      .update({ status: 'superseded' })
      .eq('order_item_id', item.id)
      .in('status', ['pending_review', 'changes_requested', 'approved']);

    const cfg = (Array.isArray(item.config) ? item.config[0] : item.config) as Record<string, unknown>;
    const prod = item.product as Record<string, unknown>;
    const div = prod.division as Record<string, unknown>;
    const tpl = item.template as { print_zones?: PrintZoneSpec; placeholders?: PlaceholderRule[] } | null;

    const widthMm = Number(cfg.width_mm);
    const heightMm = Number(cfg.height_mm);
    const zone: PrintZoneSpec = tpl?.print_zones
      ? { ...tpl.print_zones, trim_width_mm: widthMm, trim_height_mm: heightMm }
      : {
          bleed_mm: Number(cfg.bleed_mm),
          trim_width_mm: widthMm,
          trim_height_mm: heightMm,
          safe_inset_mm: Number(cfg.safe_margin_mm),
          exclusion_zones: [],
        };

    const rawDesign = (params.designPayload ?? item.design_snapshot ?? {}) as Record<string, unknown>;
    const sanitized: CanvasDesignPayload = {
      width_mm: widthMm,
      height_mm: heightMm,
      bleed_mm: Number(cfg.bleed_mm),
      safe_margin_mm: Number(cfg.safe_margin_mm),
      background_color:
        typeof rawDesign.background_color === 'string' ? rawDesign.background_color : '#FFFFFF',
      elements: Array.isArray(rawDesign.elements)
        ? rawDesign.elements.map((el) => clampElementToPrintZone(el, zone))
        : [],
      placeholder_values:
        typeof rawDesign.placeholder_values === 'object' && rawDesign.placeholder_values
          ? (rawDesign.placeholder_values as Record<string, string>)
          : {},
    };

    const artworkId =
      params.uploadedArtworkId !== undefined ? params.uploadedArtworkId : item.uploaded_artwork_id;
    let uploadedPath: string | null = null;
    if (artworkId) {
      const { data: art } = await supabase
        .from('uploaded_artworks')
        .select('storage_path')
        .eq('id', artworkId)
        .single();
      uploadedPath = art?.storage_path ?? null;
    }

    const { proofPdfPath, proofPngPath } = await printEngineService.generateAndUploadProof({
      userId: order.user_id,
      orderNumber: order.order_number,
      orderItemId: item.id,
      versionNumber: nextVersion,
      design: sanitized,
      dpi: Number(cfg.output_dpi),
      divisionFlags: {
        slug: String(div.slug),
        supports_laser_layers: Boolean(div.supports_laser_layers),
        supports_monochrome_stamp: Boolean(div.supports_monochrome_stamp),
      },
      printZones: zone,
      placeholders: tpl?.placeholders,
      uploadedStoragePath: uploadedPath,
    });

    const { data: newProof, error } = await supabase
      .from('proofs')
      .insert({
        order_id: order.id,
        order_item_id: item.id,
        version_number: nextVersion,
        status: 'pending_review',
        proof_pdf_path: proofPdfPath,
        proof_png_path: proofPngPath,
        design_snapshot: sanitized,
        created_by: params.actor.id,
      })
      .select('*')
      .single();

    if (error || !newProof) throw new AppError(500, error?.message ?? 'Failed to create revised proof');

    // Clear previous approval lock until customer approves new version
    await supabase
      .from('order_items')
      .update({ design_snapshot: sanitized, uploaded_artwork_id: artworkId })
      .eq('id', item.id);

    await supabase
      .from('production_jobs')
      .update({ active_proof_id: newProof.id, is_unlocked: false, status: 'locked' })
      .eq('order_item_id', item.id);

    await supabase
      .from('proof_change_requests')
      .update({ resolved_by_proof_id: newProof.id })
      .eq('order_id', order.id)
      .is('resolved_by_proof_id', null);

    await supabase.from('proof_approval_logs').insert({
      proof_id: newProof.id,
      order_id: order.id,
      order_item_id: item.id,
      actor_id: params.actor.id,
      actor_role: params.actor.primaryRole === 'admin' ? 'admin' : 'customer',
      action: 'submitted',
      notes: params.notes || `Proof ${newProof.version_label} submitted for review`,
    });

    await supabase.from('orders').update({ pipeline_status: 'PROOF' }).eq('id', order.id);

    const custEmail = (order.customer as { email?: string } | null)?.email;
    if (custEmail) {
      await notificationsService.sendOrderNotification({
        userId: order.user_id,
        orderId: order.id,
        recipientEmail: custEmail,
        eventType: 'proof_ready',
        title: `Proof ${newProof.version_label} Ready`,
        subject: `New Proof ${newProof.version_label} Ready — ${order.order_number}`,
        message: `Proof ${newProof.version_label} is ready for your approval.`,
      });
    }

    return newProof;
  },
};
