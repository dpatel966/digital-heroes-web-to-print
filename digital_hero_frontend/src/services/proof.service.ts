import { apiFetch } from './api-client';

export const proofService = {
  listMyProofs() {
    return apiFetch<{ proofs: Array<Record<string, unknown>> }>('/proofs');
  },
  approveProof(proofId: string, comment?: string) {
    return apiFetch<{ unlocked: boolean }>(`/proofs/${proofId}/approve`, {
      method: 'POST',
      body: JSON.stringify({ comment }),
    });
  },
  requestChanges(proofId: string, comment: string) {
    return apiFetch<{ status: string }>(`/proofs/${proofId}/request-changes`, {
      method: 'POST',
      body: JSON.stringify({ comment }),
    });
  },
  reviseProof(orderId: string, itemId: string, payload: Record<string, unknown>) {
    return apiFetch<{ proof: Record<string, unknown> }>(`/orders/${orderId}/items/${itemId}/revise-proof`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
