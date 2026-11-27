import { getSupabaseBrowserClient } from '@/lib/supabase';

const API_BASE = ((process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000').trim()).replace(/\/+$/, '');

export class ApiClientError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, message: string, code = 'API_ERROR', details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function getBearerHeaders(): Promise<Record<string, string>> {
  if (typeof window === 'undefined') return {};
  const supabase = getSupabaseBrowserClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {};
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean } = {}
): Promise<T> {
  const authHeaders = options.skipAuth ? {} : await getBearerHeaders();
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...authHeaders,
    ...((options.headers as Record<string, string>) ?? {}),
  };

  const res = await fetch(`${API_BASE}/api${path}`, {
    ...options,
    headers,
    cache: 'no-store',
  });

  const contentType = res.headers.get('content-type') || '';
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    let code = 'HTTP_ERROR';
    let details: unknown;
    if (contentType.includes('application/json')) {
      const payload = (await res.json()) as {
        error?: { message?: string; code?: string; details?: unknown } | string;
      };
      if (typeof payload.error === 'string') {
        msg = payload.error;
      } else if (payload.error) {
        msg = payload.error.message || msg;
        code = payload.error.code || code;
        details = payload.error.details;
      }
    }
    throw new ApiClientError(res.status, msg, code, details);
  }

  if (contentType.includes('application/json')) {
    const json = (await res.json()) as { success?: boolean; data?: T } & T;
    if (json && typeof json === 'object' && 'data' in json && json.data !== undefined) {
      return json.data as T;
    }
    return json as T;
  }

  return (await res.text()) as unknown as T;
}

export async function apiDownloadCsv(path: string): Promise<Blob> {
  const authHeaders = await getBearerHeaders();
  const res = await fetch(`${API_BASE}/api${path}`, { headers: authHeaders });
  if (!res.ok) throw new ApiClientError(res.status, `Download failed (${res.status})`);
  return res.blob();
}
