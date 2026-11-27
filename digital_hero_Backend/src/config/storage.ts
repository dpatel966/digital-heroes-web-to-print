import { getSupabaseAdmin } from './supabase.js';

export const STORAGE_BUCKETS = {
  PUBLIC_ASSETS: 'public-assets',
  CUSTOMER_ARTWORK: 'customer-artwork',
  PRODUCTION_FILES: 'production-files',
} as const;

export async function uploadPrivateBuffer(
  bucket: (typeof STORAGE_BUCKETS)[keyof typeof STORAGE_BUCKETS],
  storagePath: string,
  buffer: Buffer,
  contentType: string
): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.storage.from(bucket).upload(storagePath, buffer, {
    contentType,
    upsert: true,
  });
  if (error) {
    throw new Error(`Storage upload failed (${bucket}/${storagePath}): ${error.message}`);
  }
}

export async function downloadPrivateBuffer(
  bucket: (typeof STORAGE_BUCKETS)[keyof typeof STORAGE_BUCKETS],
  storagePath: string
): Promise<{ buffer: Buffer; mimeType: string } | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.storage.from(bucket).download(storagePath);
  if (error || !data) return null;
  const arr = await data.arrayBuffer();
  return {
    buffer: Buffer.from(arr),
    mimeType: data.type || 'application/octet-stream',
  };
}

export async function createSignedDownloadUrl(
  bucket: (typeof STORAGE_BUCKETS)[keyof typeof STORAGE_BUCKETS],
  storagePath: string,
  expiresInSeconds = 900,
  downloadFilename?: string
): Promise<string | null> {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase.storage
    .from(bucket)
    .createSignedUrl(storagePath, expiresInSeconds, downloadFilename ? { download: downloadFilename } : undefined);
  return data?.signedUrl ?? null;
}
