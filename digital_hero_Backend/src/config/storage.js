import { getSupabaseAdmin } from './supabase.js';

export const STORAGE_BUCKETS = {
  PUBLIC_ASSETS: 'public-assets',
  CUSTOMER_ARTWORK: 'customer-artwork',
  PRODUCTION_FILES: 'production-files',
};

export async function uploadPrivateBuffer(bucket, storagePath, buffer, contentType) {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.storage.from(bucket).upload(storagePath, buffer, {
    contentType,
    upsert: true,
  });
  if (error) {
    throw new Error(`Storage upload failed (${bucket}/${storagePath}): ${error.message}`);
  }
}

export async function downloadPrivateBuffer(bucket, storagePath) {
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
  bucket,
  storagePath,
  expiresInSeconds = 900,
  downloadFilename
) {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase.storage
    .from(bucket)
    .createSignedUrl(
      storagePath,
      expiresInSeconds,
      downloadFilename ? { download: downloadFilename } : undefined
    );
  return data?.signedUrl ?? null;
}
