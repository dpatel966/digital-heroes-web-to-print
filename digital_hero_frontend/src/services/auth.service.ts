import { apiFetch } from './api-client';
import type { RoleCode } from '@/types/domain';

export interface ProfileData {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  company_name: string;
  default_shipping_address: Record<string, string>;
  default_billing_address: Record<string, string>;
  is_active: boolean;
}

export const authService = {
  getMe() {
    return apiFetch<{ profile: ProfileData; roles: RoleCode[] }>('/me');
  },
  updateMe(payload: Partial<ProfileData>) {
    return apiFetch<{ profile: ProfileData }>('/me', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  getNotifications() {
    return apiFetch<{ notifications: Array<{ id: string; title: string; message: string; is_read: boolean; created_at: string }> }>(
      '/notifications'
    );
  },
  markNotificationRead(id: string) {
    return apiFetch<{ read: boolean }>(`/notifications/${id}/read`, {
      method: 'PATCH',
      body: JSON.stringify({}),
    });
  },
};
