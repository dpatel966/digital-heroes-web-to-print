CREATE TABLE IF NOT EXISTS public.divisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  tagline text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  default_bleed_mm numeric(6,2) NOT NULL DEFAULT 3.00 CHECK (default_bleed_mm >= 0),
  default_dpi integer NOT NULL DEFAULT 300 CHECK (default_dpi >= 150),
  supports_csv_merge boolean NOT NULL DEFAULT false,
  supports_laser_layers boolean NOT NULL DEFAULT false,
  supports_monochrome_stamp boolean NOT NULL DEFAULT false,
  hero_image_url text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_divisions_updated_at
  BEFORE UPDATE ON public.divisions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  division_id uuid NOT NULL REFERENCES public.divisions(id) ON DELETE CASCADE,
  slug text NOT NULL,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (division_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_categories_division ON public.categories(division_id);

CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  division_id uuid NOT NULL REFERENCES public.divisions(id) ON DELETE RESTRICT,
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  summary text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  base_bleed_mm numeric(6,2) NOT NULL DEFAULT 3.00 CHECK (base_bleed_mm >= 0),
  safe_margin_mm numeric(6,2) NOT NULL DEFAULT 4.00 CHECK (safe_margin_mm >= 0),
  output_dpi integer NOT NULL DEFAULT 300 CHECK (output_dpi >= 150),
  allow_designer boolean NOT NULL DEFAULT true,
  allow_upload boolean NOT NULL DEFAULT true,
  allow_csv_merge boolean NOT NULL DEFAULT false,
  xero_account_code text NOT NULL DEFAULT '200',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_products_division ON public.products(division_id);
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category_id);

CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.product_parameters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL UNIQUE REFERENCES public.products(id) ON DELETE CASCADE,
  min_width_mm numeric(8,2) NOT NULL CHECK (min_width_mm > 0),
  max_width_mm numeric(8,2) NOT NULL,
  min_height_mm numeric(8,2) NOT NULL CHECK (min_height_mm > 0),
  max_height_mm numeric(8,2) NOT NULL,
  default_width_mm numeric(8,2) NOT NULL,
  default_height_mm numeric(8,2) NOT NULL,
  size_step_mm numeric(6,2) NOT NULL DEFAULT 1.00 CHECK (size_step_mm > 0),
  size_presets jsonb NOT NULL DEFAULT '[]'::jsonb,
  supported_orientations public.orientation_type[] NOT NULL DEFAULT ARRAY['landscape'::public.orientation_type],
  min_quantity integer NOT NULL DEFAULT 1 CHECK (min_quantity >= 1),
  max_quantity integer NOT NULL DEFAULT 50000,
  allow_custom_dimensions boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (max_width_mm >= min_width_mm),
  CHECK (max_height_mm >= min_height_mm),
  CHECK (max_quantity >= min_quantity)
);

CREATE TRIGGER trg_product_parameters_updated_at
  BEFORE UPDATE ON public.product_parameters
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  category_tag text NOT NULL DEFAULT 'general',
  thickness_mm numeric(6,2),
  price_multiplier numeric(8,4) NOT NULL DEFAULT 1.0000 CHECK (price_multiplier > 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_materials_updated_at
  BEFORE UPDATE ON public.materials
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.product_materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  material_id uuid NOT NULL REFERENCES public.materials(id) ON DELETE RESTRICT,
  is_default boolean NOT NULL DEFAULT false,
  override_multiplier numeric(8,4) CHECK (override_multiplier IS NULL OR override_multiplier > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, material_id)
);

CREATE INDEX IF NOT EXISTS idx_product_materials_product ON public.product_materials(product_id);

CREATE TABLE IF NOT EXISTS public.product_finishes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL,
  unit_surcharge numeric(12,2) NOT NULL DEFAULT 0.00 CHECK (unit_surcharge >= 0),
  is_default boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, code)
);

CREATE INDEX IF NOT EXISTS idx_product_finishes_product ON public.product_finishes(product_id);

CREATE TABLE IF NOT EXISTS public.gallery_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  division_id uuid NOT NULL REFERENCES public.divisions(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  title text NOT NULL,
  spec_summary text NOT NULL DEFAULT '',
  material_tag text NOT NULL DEFAULT '',
  dimensions_label text NOT NULL DEFAULT '',
  image_url text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_featured boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_gallery_division ON public.gallery_items(division_id);
