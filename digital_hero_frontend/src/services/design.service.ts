import { apiFetch } from './api-client';

export const designService = {
  listDesigns() {
    return apiFetch<{ designs: Array<Record<string, unknown>> }>('/designs');
  },
  getDesign(id: string) {
    return apiFetch<{ design: Record<string, unknown> }>(`/designs/${id}`);
  },
  saveDesign(payload: Record<string, unknown>) {
    return apiFetch<{ design: Record<string, unknown>; readiness: { score: number; checks: unknown[] } }>(
      '/designs',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },
  deleteDesign(id: string) {
    return apiFetch<{ deleted: boolean }>(`/designs/${id}`, { method: 'DELETE' });
  },
  uploadArtwork(file: File) {
    const form = new FormData();
    form.append('file', file);
    return apiFetch<{ artwork: Record<string, unknown>; preview_url: string | null }>('/uploads/artwork', {
      method: 'POST',
      body: form,
    });
  },
  validateCsv(file: File, templateId?: string) {
    const form = new FormData();
    form.append('file', file);
    if (templateId) form.append('template_id', templateId);
    return apiFetch<{
      csv_upload: { id: string; row_count: number };
      row_count: number;
      headers: string[];
      validation_errors: string[];
      preview_rows: Array<{ rowIndex: number; values: Record<string, string>; warnings: string[] }>;
    }>('/csv/validate', {
      method: 'POST',
      body: form,
    });
  },
};
