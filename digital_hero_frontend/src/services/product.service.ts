import { apiFetch } from './api-client';
import type { Division, GalleryItem, Product, StoreSettings, TaxSettings, Template } from '@/types/domain';

export const productService = {
  getSettings() {
    return apiFetch<{ store: StoreSettings; active_tax: TaxSettings; tax_options: TaxSettings[] }>('/settings', {
      skipAuth: true,
    });
  },
  listDivisions() {
    return apiFetch<{ divisions: Division[] }>('/divisions', { skipAuth: true });
  },
  getDivisionDetail(slug: string) {
    return apiFetch<{ division: Division; products: Product[]; gallery: GalleryItem[] }>(`/divisions/${slug}`, {
      skipAuth: true,
    });
  },
  listProducts(divisionSlug?: string) {
    const q = divisionSlug && divisionSlug !== 'ALL' ? `?division=${encodeURIComponent(divisionSlug)}` : '';
    return apiFetch<{ products: Product[] }>(`/products${q}`, { skipAuth: true });
  },
  getProductDetail(slugOrId: string) {
    return apiFetch<{ product: Product; templates: Template[] }>(`/products/${slugOrId}`, { skipAuth: true });
  },
  listGallery(divisionSlug?: string) {
    const q = divisionSlug && divisionSlug !== 'ALL' ? `?division=${encodeURIComponent(divisionSlug)}` : '';
    return apiFetch<{ items: GalleryItem[] }>(`/gallery${q}`, { skipAuth: true });
  },
};
