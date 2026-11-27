import type { FastifyInstance } from 'fastify';
import { getSupabaseAdmin } from '../../config/supabase.js';
import { buildXeroInvoicePayload } from '../../integrations/accounting/xero.adapter.js';
import { getPaymentAdapter } from '../../integrations/payment/payment.adapter.js';
import { authenticate } from '../../middleware/authentication.js';
import { AppError } from '../../shared/errors/app-error.js';
import { invoicesService } from '../invoices/invoices.service.js';
import { notificationsService } from '../notifications/notifications.routes.js';

export async function capturePaidOrder(orderId: string, actorId: string, provider: string, intentId?: string) {
  const supabase = getSupabaseAdmin();
  const { data: order } = await supabase
    .from('orders')
    .select(
      '*, customer:profiles!orders_user_id_fkey(email, full_name), items:order_items(*, config:order_configurations(*), product:products(xero_account_code))'
    )
    .eq('id', orderId)
    .single();
  if (!order) throw new AppError(404, 'Order not found');
  if (order.payment_status === 'paid') return order;

  const { invoice } = await invoicesService.generateForOrder(order.id);
  const customer = order.customer as { email?: string; full_name?: string } | null;
  const items = (order.items ?? []) as Array<Record<string, unknown>>;

  const xeroPayload = buildXeroInvoicePayload({
    orderNumber: order.order_number,
    invoiceNumber: invoice.invoice_number,
    createdAt: order.created_at,
    currencyCode: order.currency_code,
    customerName: customer?.full_name || customer?.email || 'Customer',
    customerEmail: customer?.email || '',
    isPaid: true,
    taxType: 'OUTPUT2',
    items: items.map((it) => {
      const cfg = (Array.isArray(it.config) ? it.config[0] : it.config) as Record<string, unknown>;
      const prod = it.product as { xero_account_code?: string } | null;
      return {
        productName: String(it.product_name_snapshot),
        divisionSlug: String(it.division_slug),
        widthMm: Number(cfg?.width_mm ?? 100),
        heightMm: Number(cfg?.height_mm ?? 100),
        materialName: String(cfg?.material_name ?? ''),
        quantity: Number(it.quantity),
        lineSubtotalNet: Number(it.line_subtotal_net),
        lineTaxAmount: Number(it.line_tax_amount),
        xeroAccountCode: prod?.xero_account_code ?? '200',
      };
    }),
  });

  const nextStatus = order.pipeline_status === 'QUOTE' || order.pipeline_status === 'ORDER' ? 'PROOF' : order.pipeline_status;

  const { data: updated } = await supabase
    .from('orders')
    .update({
      payment_status: 'paid',
      paid_at: new Date().toISOString(),
      pipeline_status: nextStatus,
      xero_payload: xeroPayload,
    })
    .eq('id', order.id)
    .select('*')
    .single();

  await supabase.from('payments').insert({
    order_id: order.id,
    provider,
    provider_payment_intent_id: intentId ?? null,
    amount_gross: order.total_gross,
    currency_code: order.currency_code,
    status: 'paid',
    paid_at: new Date().toISOString(),
  });

  await supabase.from('pipeline_events').insert({
    order_id: order.id,
    from_status: order.pipeline_status,
    to_status: nextStatus,
    actor_id: actorId,
    note: `Payment captured (${provider}) · Invoice ${invoice.invoice_number} · Awaiting customer proof approval`,
  });

  if (customer?.email) {
    await notificationsService.sendOrderNotification({
      userId: order.user_id,
      orderId: order.id,
      recipientEmail: customer.email,
      eventType: 'order_confirmed',
      title: `Order ${order.order_number} Confirmed`,
      subject: `Order Confirmed & Proof Ready — ${order.order_number}`,
      message: `Your payment (${order.currency_code} ${Number(order.total_gross).toFixed(
        2
      )}) is captured. Please review and approve Proof v1 in your Customer Portal to unlock production.`,
    });
  }

  return updated;
}

export async function paymentsRoutes(app: FastifyInstance): Promise<void> {
  app.post('/payments/checkout/:orderId', { preHandler: [authenticate] }, async (req, reply) => {
    const { orderId } = req.params as { orderId: string };
    const supabase = getSupabaseAdmin();
    const { data: order, error } = await supabase
      .from('orders')
      .select('*, items:order_items(product_name_snapshot, quantity)')
      .eq('id', orderId)
      .eq('user_id', req.actor!.id)
      .single();

    if (error || !order) throw new AppError(404, 'Order not found');
    if (order.payment_status === 'paid') {
      await reply.send({ success: true, data: { paid: true, mode: 'already_paid' } });
      return;
    }

    const adapter = getPaymentAdapter();
    const items = (order.items ?? []) as Array<{ product_name_snapshot: string; quantity: number }>;
    const checkout = await adapter.createCheckout({
      orderId: order.id,
      orderNumber: order.order_number,
      customerEmail: req.actor!.email,
      amountGross: Number(order.total_gross),
      currencyCode: order.currency_code,
      description: items.map((i) => `${i.product_name_snapshot} x${i.quantity}`).join(' | '),
    });

    if (checkout.paidImmediately) {
      await capturePaidOrder(order.id, req.actor!.id, checkout.provider, checkout.paymentIntentId);
    } else {
      await supabase.from('orders').update({ payment_status: 'pending' }).eq('id', order.id);
      await supabase.from('payments').insert({
        order_id: order.id,
        provider: checkout.provider,
        provider_session_id: checkout.sessionId,
        amount_gross: order.total_gross,
        currency_code: order.currency_code,
        status: 'pending',
      });
    }

    await reply.send({ success: true, data: checkout });
  });

  app.post('/webhooks/stripe', { config: { rawBody: true } }, async (req, reply) => {
    const sig = req.headers['stripe-signature'];
    if (!sig || typeof sig !== 'string') {
      throw new AppError(400, 'Missing stripe-signature');
    }
    const adapter = getPaymentAdapter();
    const rawBody = (req as unknown as { rawBody?: Buffer }).rawBody ?? Buffer.from(JSON.stringify(req.body));
    const verified = adapter.verifyWebhook(rawBody, sig);
    if (verified?.orderId) {
      const supabase = getSupabaseAdmin();
      const { data: ord } = await supabase.from('orders').select('user_id').eq('id', verified.orderId).single();
      if (ord) {
        await capturePaidOrder(verified.orderId, ord.user_id, 'stripe', verified.paymentIntentId);
      }
    }
    await reply.send({ received: true });
  });
}
