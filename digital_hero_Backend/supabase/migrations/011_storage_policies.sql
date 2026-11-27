-- ============================================================================
-- Migration 011: Supabase Storage Buckets & Strict Access Policies
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'public-assets',
    'public-assets',
    true,
    10485760,
    ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
  ),
  (
    'customer-artwork',
    'customer-artwork',
    false,
    52428800,
    ARRAY['application/pdf', 'image/png', 'image/jpeg', 'image/svg+xml', 'application/postscript', 'text/csv', 'application/octet-stream']
  ),
  (
    'production-files',
    'production-files',
    false,
    104857600,
    ARRAY['application/pdf', 'image/png', 'image/svg+xml', 'application/zip']
  )
ON CONFLICT (id) DO NOTHING;

-- public-assets: world-readable, admin-writable
DROP POLICY IF EXISTS "Public read public-assets" ON storage.objects;
CREATE POLICY "Public read public-assets"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'public-assets');

DROP POLICY IF EXISTS "Admin write public-assets" ON storage.objects;
CREATE POLICY "Admin write public-assets"
  ON storage.objects FOR ALL
  USING (bucket_id = 'public-assets' AND public.is_admin())
  WITH CHECK (bucket_id = 'public-assets' AND public.is_admin());

-- customer-artwork: isolated per {user_id}/ prefix or admin
DROP POLICY IF EXISTS "Customer read own artwork" ON storage.objects;
CREATE POLICY "Customer read own artwork"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'customer-artwork'
    AND (public.is_admin() OR (storage.foldername(name))[1] = auth.uid()::text)
  );

DROP POLICY IF EXISTS "Customer write own artwork" ON storage.objects;
CREATE POLICY "Customer write own artwork"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'customer-artwork'
    AND (public.is_admin() OR (storage.foldername(name))[1] = auth.uid()::text)
  );

DROP POLICY IF EXISTS "Customer update own artwork" ON storage.objects;
CREATE POLICY "Customer update own artwork"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'customer-artwork'
    AND (public.is_admin() OR (storage.foldername(name))[1] = auth.uid()::text)
  );

DROP POLICY IF EXISTS "Customer delete own artwork" ON storage.objects;
CREATE POLICY "Customer delete own artwork"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'customer-artwork'
    AND (public.is_admin() OR (storage.foldername(name))[1] = auth.uid()::text)
  );

-- production-files: STRICTLY ADMIN & BACKEND SERVICE ROLE ONLY (Zero Customer Access)
DROP POLICY IF EXISTS "Admin only production-files" ON storage.objects;
CREATE POLICY "Admin only production-files"
  ON storage.objects FOR ALL
  USING (bucket_id = 'production-files' AND public.is_admin())
  WITH CHECK (bucket_id = 'production-files' AND public.is_admin());
