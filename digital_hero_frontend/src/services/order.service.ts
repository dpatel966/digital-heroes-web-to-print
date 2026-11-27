import { apiFetch } from './api-client';

export const orderService = {
  listMyOrders() {
    return apiFetch<{ orders: Array<Record<string, unknown>> }>('/orders');
  },
  getMyOrder(id: string) {
    return apiFetch<{
      order: Record<string, unknown>;
      items: Array<Record<string, unknown>>;
      proofs: Array<Record<string, unknown>>;
      approval_logs: Array<Record<string, unknown>>;
      pipeline_events: Array<Record<string, unknown>>;
      invoice: Record<string, unknown> | null;
    }>(`/orders/${id}`);
  },
  createOrder(payload: Record<string, unknown>) {
    return apiFetch<{ order: { id: string; order_number: string }; items: unknown[] }>('/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  checkoutOrder(orderId: string) {
    return apiFetch<{
      provider: string;
      modeLabel: string;
      paidImmediately: boolean;
      checkoutUrl?: string;
    }>(`/payments/checkout/${orderId}`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  reorder(orderId: string, quantity?: number) {
    return apiFetch<{ order: { id: string; order_number: string } }>(`/orders/${orderId}/reorder`, {
      method: 'POST',
      body: JSON.stringify(quantity ? { quantity } : {}),
    });
  },
  getInvoice(orderId: string) {
    return apiFetch<{ invoice: Record<string, unknown>; download_url: string }>(`/orders/${orderId}/invoice`);
  },
  listInvoices() {
    return apiFetch<{ invoices: Array<Record<string, unknown>> }>('/invoices');
  },
};
