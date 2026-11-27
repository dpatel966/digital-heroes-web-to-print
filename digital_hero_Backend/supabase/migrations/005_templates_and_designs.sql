-- ============================================================================
-- Migration 005: Templates, Placeholders, Saved Designs & Artwork Uploads
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  slug text NOT NULL,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  thumbnail_url text NOT NULL DEFAULT '',
  print_zones jsonb NOT NULL DEFAULT '{}'::jsonb,
  csv_schema jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_templates_product ON public.templates(product_id);

CREATE TRIGGER trg_templates_updated_at
  BEFORE UPDATE ON public.templates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.template_placeholders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id uuid NOT NULL REFERENCES public.templates(id) ON DELETE CASCADE,
  placeholder_key text NOT NULL,
  label text NOT NULL,
  x_mm numeric(8,2) NOT NULL,
  y_mm numeric(8,2) NOT NULL,
  width_mm numeric(8,2) NOT NULL CHECK (width_mm > 0),
  height_mm numeric(8,2) NOT NULL CHECK (height_mm > 0),
  min_font_size numeric(6,2) NOT NULL DEFAULT 6.00 CHECK (min_font_size > 0),
  max_font_size numeric(6,2) NOT NULL DEFAULT 48.00,
  shrink_to_fit boolean NOT NULL DEFAULT true,
  min_tracking numeric(5,2) NOT NULL DEFAULT -1.50,
  max_tracking numeric(5,2) NOT NULL DEFAULT 2.00,
  text_align text NOT NULL DEFAULT 'center' CHECK (text_align IN ('left', 'center', 'right')),
  font_family text NOT NULL DEFAULT 'Space Grotesk',
  color_hex text NOT NULL DEFAULT '#111318',
  is_required boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  UNIQUE (template_id, placeholder_key),
  CHECK (max_font_size >= min_font_size)
);

CREATE INDEX IF NOT EXISTS idx_template_placeholders_tpl ON public.template_placeholders(template_id);

CREATE TABLE IF NOT EXISTS public.saved_designs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  organization_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  template_id uuid REFERENCES public.templates(id) ON DELETE SET NULL,
  title text NOT NULL,
  design_mode public.design_mode_type NOT NULL DEFAULT 'template',
  config_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  canvas_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  readiness_score integer NOT NULL DEFAULT 100 CHECK (readiness_score BETWEEN 0 AND 100),
  readiness_checks jsonb NOT NULL DEFAULT '[]'::jsonb,
  active_version_number integer NOT NULL DEFAULT 1,
  last_ordered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_saved_designs_user ON public.saved_designs(user_id, updated_at DESC);

CREATE TRIGGER trg_saved_designs_updated_at
  BEFORE UPDATE ON public.saved_designs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.design_elements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  saved_design_id uuid NOT NULL REFERENCES public.saved_designs(id) ON DELETE CASCADE,
  element_type text NOT NULL CHECK (element_type IN ('text', 'image', 'rect', 'circle')),
  placeholder_key text,
  x_mm numeric(8,2) NOT NULL,
  y_mm numeric(8,2) NOT NULL,
  width_mm numeric(8,2) NOT NULL CHECK (width_mm > 0),
  height_mm numeric(8,2) NOT NULL CHECK (height_mm > 0),
  rotation_deg numeric(6,2) NOT NULL DEFAULT 0,
  layer_order integer NOT NULL DEFAULT 0,
  style_props jsonb NOT NULL DEFAULT '{}'::jsonb,
  content text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_design_elements_design ON public.design_elements(saved_design_id, layer_order);

CREATE TABLE IF NOT EXISTS public.design_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  saved_design_id uuid NOT NULL REFERENCES public.saved_designs(id) ON DELETE CASCADE,
  version_number integer NOT NULL CHECK (version_number >= 1),
  canvas_json jsonb NOT NULL,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (saved_design_id, version_number)
);

CREATE TABLE IF NOT EXISTS public.uploaded_artworks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  saved_design_id uuid REFERENCES public.saved_designs(id) ON DELETE SET NULL,
  file_name text NOT NULL,
  file_ext text NOT NULL CHECK (file_ext IN ('pdf', 'svg', 'ai', 'png', 'jpg', 'jpeg')),
  mime_type text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0),
  storage_bucket text NOT NULL DEFAULT 'customer-artwork',
  storage_path text NOT NULL,
  width_px integer,
  height_px integer,
  processing_status text NOT NULL DEFAULT 'verified' CHECK (processing_status IN ('verified', 'preserved_master', 'rejected')),
  validation_notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_uploaded_artworks_user ON public.uploaded_artworks(user_id, created_at DESC);
