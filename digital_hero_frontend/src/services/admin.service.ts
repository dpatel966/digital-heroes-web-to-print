import { apiDownloadCsv, apiFetch } from './api-client';
import type { PipelineStatus } from '@/types/domain';

export const adminService = {
  listOrders(params: Record<string, string>) {
    const q = new URLSearchParams(params).toString();
    return apiFetch<{ orders: Array<Record<string, unknown>> }>(`/admin/orders?${q}`);
  },
  getOrderDetail(id: string) {
    return apiFetch<{
      order: Record<string, unknown>;
      items: Array<Record<string, unknown>>;
      proofs: Array<Record<string, unknown>>;
      approval_logs: Array<Record<string, unknown>>;
      pipeline_events: Array<Record<string, unknown>>;
      production_jobs: Array<Record<string, unknown>>;
    }>(`/admin/orders/${id}`);
  },
  transitionStatus(orderId: string, pipeline_status: PipelineStatus, note?: string) {
    return apiFetch<{ order: Record<string, unknown> }>(`/admin/orders/${orderId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ pipeline_status, note }),
    });
  },
  archiveOrder(orderId: string, is_archived: boolean) {
    return apiFetch<{ order: Record<string, unknown> }>(`/admin/orders/${orderId}/archive`, {
      method: 'PATCH',
      body: JSON.stringify({ is_archived }),
    });
  },
  getProductionFiles(orderId: string) {
    return apiFetch<{
      order_number: string;
      jobs: Array<{
        job_id: string;
        output_directory: string;
        files: Array<{
          file_name: string;
          file_kind: string;
          size_bytes: number;
          download_url: string | null;
        }>;
      }>;
    }>(`/admin/orders/${orderId}/production-files`);
  },
  getProductionQueue() {
    return apiFetch<{ jobs: Array<Record<string, unknown>> }>('/admin/production-queue');
  },
  getReports() {
    return apiFetch<{
      totals: Record<string, number>;
      pipeline_counts: Record<string, number>;
      division_throughput: Array<{ slug: string; name: string; jobs: number; units: number; revenue_gross: number }>;
    }>('/admin/reports');
  },
  downloadXeroCsv() {
    return apiDownloadCsv('/admin/reports/xero-export');
  },
  listUsers() {
    return apiFetch<{ users: Array<Record<string, unknown>> }>('/admin/users');
  },
  updateUser(id: string, body: { is_active?: boolean; role?: 'customer' | 'admin' }) {
    return apiFetch<{ user: Record<string, unknown> }>(`/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },
  listAdminProducts() {
    return apiFetch<{ products: Array<Record<string, unknown>> }>('/admin/products');
  },
  createProduct(payload: Record<string, unknown>) {
    return apiFetch<{ product: Record<string, unknown> }>('/admin/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateProduct(id: string, payload: Record<string, unknown>) {
    return apiFetch<{ product: Record<string, unknown> }>(`/admin/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  listCategories() {
    return apiFetch<{ categories: Array<Record<string, unknown>> }>('/categories', { skipAuth: true });
  },
  createCategory(payload: Record<string, unknown>) {
    return apiFetch('/admin/categories', { method: 'POST', body: JSON.stringify(payload) });
  },
  updateCategory(id: string, payload: Record<string, unknown>) {
    return apiFetch(`/admin/categories/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
  },
  listMaterials() {
    return apiFetch<{ materials: Array<Record<string, unknown>> }>('/materials', { skipAuth: true });
  },
  createMaterial(payload: Record<string, unknown>) {
    return apiFetch('/admin/materials', { method: 'POST', body: JSON.stringify(payload) });
  },
  updateMaterial(id: string, payload: Record<string, unknown>) {
    return apiFetch(`/admin/materials/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
  },
  listTemplates() {
    return apiFetch<{ templates: Array<Record<string, unknown>> }>('/templates', { skipAuth: true });
  },
  createTemplate(payload: Record<string, unknown>) {
    return apiFetch('/admin/templates', { method: 'POST', body: JSON.stringify(payload) });
  },
  updateTemplate(id: string, payload: Record<string, unknown>) {
    return apiFetch(`/admin/templates/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
  },
  updatePricing(productId: string, payload: Record<string, unknown>) {
    return apiFetch(`/admin/pricing/${productId}`, { method: 'PUT', body: JSON.stringify(payload) });
  },
  updateSettings(payload: Record<string, unknown>) {
    return apiFetch('/admin/settings', { method: 'PUT', body: JSON.stringify(payload) });
  },
  createDivision(payload: Record<string, unknown>) {
    return apiFetch('/admin/divisions', { method: 'POST', body: JSON.stringify(payload) });
  },
  updateDivision(id: string, payload: Record<string, unknown>) {
    return apiFetch(`/admin/divisions/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
  },
  createGalleryItem(payload: Record<string, unknown>) {
    return apiFetch('/admin/gallery', { method: 'POST', body: JSON.stringify(payload) });
  },
  deleteGalleryItem(id: string) {
    return apiFetch(`/admin/gallery/${id}`, { method: 'DELETE' });
  },
};
