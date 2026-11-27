import { STORAGE_BUCKETS, createSignedDownloadUrl } from '../../config/storage.js';
import { getSupabaseAdmin } from '../../config/supabase.js';
import { AppError } from '../../shared/errors/app-error.js';
import type {
  AuthenticatedActor,
  CanvasDesignPayload,
  PlaceholderRule,
  PrintZoneSpec,
} from '../../shared/types/common.js';
import {
  clampElementToPrintZone,
  evaluateDesignReadiness,
} from '../../shared/utils/print-constraints.js';
import { pricingService } from '../pricing/pricing.service.js';
import { printEngineService } from '../print-engine/print-engine.service.js';
import type { CreateOrderInput } from './orders.schema.js';

export const ordersService = {
  async assertCustomerOwnership(orderId: string, actor: AuthenticatedActor) {
    const supabase = getSupabaseAdmin();
    const { data: order, error } = await supabase
      .from('orders')
      .select('id, user_id')
      .eq('id', orderId)
      .single();
    if (error || !order) throw new AppError(404, 'Order not found');
    if (order.user_id !== actor.id && !actor.roles.includes('admin')) {
      throw new AppError(403, 'Forbidden: cannot access another customer order');
    }
  },

  async listCustomerOrders(userId: string) {
    const supabase = getSupabaseAdmin();
    // Customer projection strictly excludes internal production_jobs / production_files
    const { data, error } = await supabase
      .from('orders')
      .select(
        `id, order_number, pipeline_status, payment_status, is_archived, currency_code,
         tax_label, tax_rate_percent, subtotal_net, discount_amount, tax_amount, total_gross,
         paid_at, completed_at, created_at,
         items:order_items(id, product_id, division_slug, product_name_snapshot, design_mode,
           quantity, unit_price_net, discount_percent, line_total_gross,
           config:order_configurations(*)),
         proofs(id, order_item_id, version_label, status),
         invoices(id, invoice_number, issued_at)`
      )
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw new AppError(500, error.message);
    return data ?? [];
  },

  async getCustomerOrderDetail(orderId: string, userId: string) {
    const supabase = getSupabaseAdmin();
    const { data: order, error } = await supabase
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .eq('user_id', userId)
      .single();
    if (error || !order) throw new AppError(404, 'Order not found');

    const [{ data: items }, { data: proofs }, { data: logs }, { data: events }, { data: invoice }] =
      await Promise.all([
        supabase.from('order_items').select('*, config:order_configurations(*)').eq('order_id', order.id),
        supabase.from('proofs').select('*').eq('order_id', order.id).order('version_number', { ascending: false }),
        supabase.from('proof_approval_logs').select('*').eq('order_id', order.id).order('created_at', { ascending: false }),
        supabase.from('pipeline_events').select('*').eq('order_id', order.id).order('created_at', { ascending: false }),
        supabase.from('invoices').select('*').eq('order_id', order.id).maybeSingle(),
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

    const invoiceUrl = invoice?.storage_path
      ? await createSignedDownloadUrl(STORAGE_BUCKETS.CUSTOMER_ARTWORK, invoice.storage_path, 3600)
      : null;

    return {
      order,
      items: items ?? [],
      proofs: proofsWithUrls,
      approval_logs: logs ?? [],
      pipeline_events: events ?? [],
      invoice: invoice ? { ...invoice, download_url: invoiceUrl } : null,
    };
  },

  async createOrder(actor: AuthenticatedActor, input: CreateOrderInput) {
    const supabase = getSupabaseAdmin();

    let subtotalNet = 0;
    let discountAmount = 0;
    let taxAmount = 0;
    let totalGross = 0;
    let currencyCode = 'INR';
    let taxLabel = 'GST';
    let taxRatePercent = 18;

    const prepared = [];

    for (const item of input.items) {
      const { product, breakdown } = await pricingService.calculateAuthoritative(
        { product_id: item.product_id },
        {
          width_mm: item.width_mm,
          height_mm: item.height_mm,
          orientation: item.orientation,
          material_code: item.material_code,
          finish_code: item.finish_code,
          quantity: item.quantity,
        },
        actor.id
      );

      currencyCode = breakdown.currency_code;
      taxLabel = breakdown.tax_label;
      taxRatePercent = breakdown.tax_rate_percent;
      subtotalNet += breakdown.subtotal_net;
      discountAmount += breakdown.discount_savings;
      taxAmount += breakdown.tax_amount;
      totalGross += breakdown.total_gross;

      let printZones: PrintZoneSpec = {
        bleed_mm: Number(product.base_bleed_mm),
        trim_width_mm: item.width_mm,
        trim_height_mm: item.height_mm,
        safe_inset_mm: Number(product.safe_margin_mm),
        exclusion_zones: [],
      };
      let placeholders: PlaceholderRule[] = [];

      if (item.template_id) {
        const { data: tpl } = await supabase
          .from('templates')
          .select('print_zones, placeholders:template_placeholders(*)')
          .eq('id', item.template_id)
          .single();
        if (tpl) {
          printZones = {
            ...(tpl.print_zones as PrintZoneSpec),
            trim_width_mm: item.width_mm,
            trim_height_mm: item.height_mm,
          };
          placeholders = (tpl.placeholders ?? []) as PlaceholderRule[];
        }
      }

      const rawElements = Array.isArray(item.design_payload.elements)
        ? item.design_payload.elements
        : [];
      const sanitized: CanvasDesignPayload = {
        width_mm: item.width_mm,
        height_mm: item.height_mm,
        bleed_mm: Number(product.base_bleed_mm),
        safe_margin_mm: Number(product.safe_margin_mm),
        background_color:
          typeof item.design_payload.background_color === 'string'
            ? item.design_payload.background_color
            : '#FFFFFF',
        elements: rawElements.map((el) => clampElementToPrintZone(el, printZones)),
        placeholder_values:
          typeof item.design_payload.placeholder_values === 'object' &&
          item.design_payload.placeholder_values
            ? (item.design_payload.placeholder_values as Record<string, string>)
            : {},
      };

      prepared.push({ item, product, breakdown, printZones, placeholders, sanitized });
    }

    const initialStatus = input.as_quote ? 'QUOTE' : 'ORDER';
    const { data: order, error: ordErr } = await supabase
      .from('orders')
      .insert({
        user_id: actor.id,
        pipeline_status: initialStatus,
        payment_status: 'unpaid',
        currency_code: currencyCode,
        tax_label: taxLabel,
        tax_rate_percent: taxRatePercent,
        subtotal_net: Number(subtotalNet.toFixed(2)),
        discount_amount: Number(discountAmount.toFixed(2)),
        tax_amount: Number(taxAmount.toFixed(2)),
        total_gross: Number(totalGross.toFixed(2)),
        shipping_address: input.shipping_address,
        billing_address: input.billing_address,
        customer_notes: input.customer_notes,
      })
      .select('*')
      .single();

    if (ordErr || !order) throw new AppError(500, ordErr?.message ?? 'Failed to create order');

    await supabase.from('pipeline_events').insert({
      order_id: order.id,
      from_status: null,
      to_status: initialStatus,
      actor_id: actor.id,
      note: input.as_quote ? 'Configuration saved as Quote' : 'Order submitted by customer',
    });

    const createdItems = [];

    for (const p of prepared) {
      const div = p.product.division as Record<string, unknown>;
      let savedDesignId = p.item.saved_design_id ?? null;

      if (input.save_designs && !savedDesignId) {
        const readiness = evaluateDesignReadiness(p.sanitized, p.printZones);
        const { data: sd } = await supabase
          .from('saved_designs')
          .insert({
            user_id: actor.id,
            product_id: String(p.product.id),
            template_id: p.item.template_id ?? null,
            title: `${p.product.name} (${p.item.width_mm}x${p.item.height_mm}mm)`,
            design_mode: p.item.design_mode,
            config_snapshot: {
              width_mm: p.item.width_mm,
              height_mm: p.item.height_mm,
              orientation: p.item.orientation,
              material_code: p.item.material_code,
              finish_code: p.item.finish_code,
              quantity: p.item.quantity,
            },
            canvas_json: p.sanitized,
            readiness_score: readiness.score,
            readiness_checks: readiness.checks,
            last_ordered_at: new Date().toISOString(),
          })
          .select('id')
          .single();
        savedDesignId = sd?.id ?? null;
      }

      let uploadedPath: string | null = null;
      if (p.item.uploaded_artwork_id) {
        const { data: art } = await supabase
          .from('uploaded_artworks')
          .select('storage_path')
          .eq('id', p.item.uploaded_artwork_id)
          .single();
        uploadedPath = art?.storage_path ?? null;
      }

      const { data: orderItem, error: itemErr } = await supabase
        .from('order_items')
        .insert({
          order_id: order.id,
          product_id: String(p.product.id),
          division_slug: String(div.slug),
          product_name_snapshot: String(p.product.name),
          saved_design_id: savedDesignId,
          template_id: p.item.template_id ?? null,
          uploaded_artwork_id: p.item.uploaded_artwork_id ?? null,
          design_mode: p.item.design_mode,
          quantity: p.item.quantity,
          unit_price_net: p.breakdown.discounted_unit_net,
          discount_percent: p.breakdown.volume_discount_percent,
          line_subtotal_net: p.breakdown.subtotal_net,
          line_tax_amount: p.breakdown.tax_amount,
          line_total_gross: p.breakdown.total_gross,
          design_snapshot: p.sanitized,
        })
        .select('*')
        .single();

      if (itemErr || !orderItem) throw new AppError(500, itemErr?.message ?? 'Failed to insert order item');

      await supabase.from('order_configurations').insert({
        order_item_id: orderItem.id,
        width_mm: p.item.width_mm,
        height_mm: p.item.height_mm,
        orientation: p.item.orientation,
        material_code: p.item.material_code,
        material_name: p.breakdown.material_name,
        finish_code: p.item.finish_code,
        finish_name: p.breakdown.finish_name,
        bleed_mm: Number(p.product.base_bleed_mm),
        safe_margin_mm: Number(p.product.safe_margin_mm),
        output_dpi: Number(p.product.output_dpi),
        raw_config: p.item,
      });

      if (p.item.csv_upload_id) {
        await supabase
          .from('csv_uploads')
          .update({ order_id: order.id, order_item_id: orderItem.id })
          .eq('id', p.item.csv_upload_id)
          .eq('user_id', actor.id);
      }

      const { proofPdfPath, proofPngPath } = await printEngineService.generateAndUploadProof({
        userId: actor.id,
        orderNumber: order.order_number,
        orderItemId: orderItem.id,
        versionNumber: 1,
        design: p.sanitized,
        dpi: Number(p.product.output_dpi),
        divisionFlags: {
          slug: String(div.slug),
          supports_laser_layers: Boolean(div.supports_laser_layers),
          supports_monochrome_stamp: Boolean(div.supports_monochrome_stamp),
        },
        printZones: p.printZones,
        placeholders: p.placeholders,
        uploadedStoragePath: uploadedPath,
      });

      const { data: proof } = await supabase
        .from('proofs')
        .insert({
          order_id: order.id,
          order_item_id: orderItem.id,
          version_number: 1,
          status: 'pending_review',
          proof_pdf_path: proofPdfPath,
          proof_png_path: proofPngPath,
          design_snapshot: p.sanitized,
          created_by: actor.id,
        })
        .select('*')
        .single();

      if (proof) {
        await supabase.from('proof_approval_logs').insert({
          proof_id: proof.id,
          order_id: order.id,
          order_item_id: orderItem.id,
          actor_id: actor.id,
          actor_role: actor.primaryRole === 'admin' ? 'admin' : 'customer',
          action: 'generated',
          notes: 'v1 proof generated automatically upon order configuration',
        });

        await supabase.from('production_jobs').insert({
          order_id: order.id,
          order_item_id: orderItem.id,
          active_proof_id: proof.id,
          is_unlocked: false,
          status: 'locked',
          output_directory: printEngineService.formatProductionDirectory(order.order_number, String(div.slug)),
        });
      }

      createdItems.push(orderItem);
    }

    return { order, items: createdItems };
  },

  async reorder(sourceOrderId: string, actor: AuthenticatedActor, quantityOverride?: number) {
    const supabase = getSupabaseAdmin();
    const { data: source, error } = await supabase
      .from('orders')
      .select('*, items:order_items(*, config:order_configurations(*))')
      .eq('id', sourceOrderId)
      .eq('user_id', actor.id)
      .single();

    if (error || !source) throw new AppError(404, 'Source order not found');
    const sourceItems = (source.items ?? []) as Array<Record<string, unknown>>;
    if (sourceItems.length === 0) throw new AppError(400, 'No items to reorder');

    const payload: CreateOrderInput = {
      shipping_address: source.shipping_address,
      billing_address: source.billing_address,
      customer_notes: `One-click reorder from ${source.order_number}`,
      as_quote: false,
      save_designs: false,
      items: sourceItems.map((it) => {
        const cfg = (Array.isArray(it.config) ? it.config[0] : it.config) as Record<string, unknown>;
        return {
          product_id: String(it.product_id),
          saved_design_id: (it.saved_design_id as string | null) ?? null,
          template_id: (it.template_id as string | null) ?? null,
          uploaded_artwork_id: (it.uploaded_artwork_id as string | null) ?? null,
          design_mode: it.design_mode as 'template' | 'upload',
          width_mm: Number(cfg.width_mm),
          height_mm: Number(cfg.height_mm),
          orientation: cfg.orientation as 'landscape' | 'portrait' | 'square',
          material_code: String(cfg.material_code),
          finish_code: String(cfg.finish_code ?? 'none'),
          quantity: quantityOverride && quantityOverride >= 1 ? quantityOverride : Number(it.quantity),
          design_payload: (it.design_snapshot ?? {}) as Record<string, unknown>,
        };
      }),
    };

    return this.createOrder(actor, payload);
  },
};
