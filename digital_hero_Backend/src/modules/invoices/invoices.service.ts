import type { FastifyInstance } from 'fastify';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
  STORAGE_BUCKETS,
  createSignedDownloadUrl,
  uploadPrivateBuffer,
} from '../../config/storage.js';
import { getSupabaseAdmin } from '../../config/supabase.js';
import { authenticate } from '../../middleware/authentication.js';
import { AppError } from '../../shared/errors/app-error.js';

export const invoicesService = {
  async generateForOrder(orderId: string) {
    const supabase = getSupabaseAdmin();
    const { data: existing } = await supabase
      .from('invoices')
      .select('*')
      .eq('order_id', orderId)
      .maybeSingle();

    if (existing) {
      const signedUrl = await createSignedDownloadUrl(
        STORAGE_BUCKETS.CUSTOMER_ARTWORK,
        existing.storage_path,
        1800,
        `${existing.invoice_number}.pdf`
      );
      return { invoice: existing, download_url: signedUrl };
    }

    const { data: order, error } = await supabase
      .from('orders')
      .select(
        '*, customer:profiles!orders_user_id_fkey(email, full_name), items:order_items(*, config:order_configurations(*))'
      )
      .eq('id', orderId)
      .single();

    if (error || !order) throw new AppError(404, 'Order not found for invoice');

    const { data: seqRes } = await supabase.rpc('next_invoice_number');
    const invoiceNumber =
      typeof seqRes === 'string' ? seqRes : `INV-${order.order_number}`;

    const pdf = await PDFDocument.create();
    const page = pdf.addPage([595.28, 841.89]);
    const fontReg = await pdf.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);

    const customer = order.customer as { email?: string; full_name?: string } | null;

    page.drawText('DIGITAL HEROES PRINT HOUSE', { x: 48, y: 785, size: 18, font: fontBold, color: rgb(0.07, 0.07, 0.09) });
    page.drawText('TAX INVOICE / RECEIPT', { x: 380, y: 785, size: 14, font: fontBold, color: rgb(0.11, 0.26, 0.2) });

    page.drawText(`Invoice: ${invoiceNumber}`, { x: 380, y: 765, size: 9.5, font: fontReg });
    page.drawText(`Order: ${order.order_number}`, { x: 380, y: 750, size: 9.5, font: fontReg });
    page.drawText(`Status: ${String(order.payment_status).toUpperCase()}`, { x: 380, y: 735, size: 9.5, font: fontReg });
    page.drawText(`Date: ${String(order.created_at).slice(0, 10)}`, { x: 380, y: 720, size: 9.5, font: fontReg });

    page.drawText(`Billed To: ${customer?.full_name || customer?.email || 'Customer'}`, { x: 48, y: 745, size: 10, font: fontBold });
    page.drawText(`Email: ${customer?.email || ''}`, { x: 48, y: 730, size: 9.5, font: fontReg });

    let y = 675;
    page.drawRectangle({ x: 48, y: y - 4, width: 499, height: 22, color: rgb(0.07, 0.07, 0.09) });
    page.drawText('ITEM & SPECIFICATION', { x: 56, y: y + 3, size: 8.5, font: fontBold, color: rgb(1, 1, 1) });
    page.drawText('QTY', { x: 330, y: y + 3, size: 8.5, font: fontBold, color: rgb(1, 1, 1) });
    page.drawText('NET', { x: 390, y: y + 3, size: 8.5, font: fontBold, color: rgb(1, 1, 1) });
    page.drawText('TOTAL', { x: 470, y: y + 3, size: 8.5, font: fontBold, color: rgb(1, 1, 1) });
    y -= 28;

    const items = (order.items ?? []) as Array<Record<string, unknown>>;
    for (const item of items) {
      const cfg = (Array.isArray(item.config) ? item.config[0] : item.config) as Record<string, unknown> | null;
      page.drawText(String(item.product_name_snapshot), { x: 56, y, size: 9.5, font: fontBold });
      page.drawText(
        `${cfg?.width_mm ?? ''}x${cfg?.height_mm ?? ''}mm · ${cfg?.material_name ?? ''}`,
        { x: 56, y: y - 12, size: 8, font: fontReg, color: rgb(0.35, 0.35, 0.38) }
      );
      page.drawText(String(item.quantity), { x: 330, y, size: 9, font: fontReg });
      page.drawText(`${order.currency_code} ${Number(item.line_subtotal_net).toFixed(2)}`, { x: 390, y, size: 9, font: fontReg });
      page.drawText(`${order.currency_code} ${Number(item.line_total_gross).toFixed(2)}`, { x: 470, y, size: 9, font: fontBold });
      y -= 36;
    }

    y -= 18;
    page.drawText(`Subtotal Net: ${order.currency_code} ${Number(order.subtotal_net).toFixed(2)}`, { x: 360, y, size: 9.5, font: fontReg });
    page.drawText(`${order.tax_label} (${order.tax_rate_percent}%): ${order.currency_code} ${Number(order.tax_amount).toFixed(2)}`, { x: 360, y: y - 16, size: 9.5, font: fontReg });
    page.drawText(`Total Gross: ${order.currency_code} ${Number(order.total_gross).toFixed(2)}`, { x: 360, y: y - 36, size: 11, font: fontBold, color: rgb(0.11, 0.26, 0.2) });

    const pdfBuf = Buffer.from(await pdf.save());
    const storagePath = `${order.user_id}/invoices/${invoiceNumber}.pdf`;
    await uploadPrivateBuffer(STORAGE_BUCKETS.CUSTOMER_ARTWORK, storagePath, pdfBuf, 'application/pdf');

    const { data: invoice, error: invErr } = await supabase
      .from('invoices')
      .insert({
        order_id: order.id,
        invoice_number: invoiceNumber,
        user_id: order.user_id,
        currency_code: order.currency_code,
        subtotal_net: order.subtotal_net,
        tax_amount: order.tax_amount,
        total_gross: order.total_gross,
        storage_path: storagePath,
      })
      .select('*')
      .single();

    if (invErr || !invoice) throw new AppError(500, invErr?.message ?? 'Failed to save invoice');

    const download_url = await createSignedDownloadUrl(
      STORAGE_BUCKETS.CUSTOMER_ARTWORK,
      storagePath,
      1800,
      `${invoiceNumber}.pdf`
    );

    return { invoice, download_url };
  },
};

export async function invoicesRoutes(app: FastifyInstance): Promise<void> {
  app.get('/invoices', { preHandler: [authenticate] }, async (req, reply) => {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('invoices')
      .select('*, order:orders(order_number, pipeline_status, payment_status)')
      .eq('user_id', req.actor!.id)
      .order('issued_at', { ascending: false });
    if (error) throw new AppError(500, error.message);
    const enriched = await Promise.all(
      (data ?? []).map(async (inv) => ({
        ...inv,
        download_url: await createSignedDownloadUrl(
          STORAGE_BUCKETS.CUSTOMER_ARTWORK,
          inv.storage_path,
          1800,
          `${inv.invoice_number}.pdf`
        ),
      }))
    );
    await reply.send({ success: true, data: { invoices: enriched } });
  });
}
