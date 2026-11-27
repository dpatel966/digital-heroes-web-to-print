-- ============================================================================
-- Migration 004: Pricing Rules, Volume Discounts, Tax Settings & Calculations
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.tax_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tax_code text NOT NULL UNIQUE,
  tax_label text NOT NULL DEFAULT 'GST',
  rate_percent numeric(5,2) NOT NULL DEFAULT 18.00 CHECK (rate_percent >= 0 AND rate_percent <= 50),
  inclusive_display boolean NOT NULL DEFAULT true,
  is_default boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_tax_settings_updated_at
  BEFORE UPDATE ON public.tax_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.pricing_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL UNIQUE REFERENCES public.products(id) ON DELETE CASCADE,
  base_setup_fee numeric(12,2) NOT NULL DEFAULT 0.00 CHECK (base_setup_fee >= 0),
  base_rate_per_sq_cm numeric(12,4) NOT NULL CHECK (base_rate_per_sq_cm >= 0),
  min_unit_price numeric(12,2) NOT NULL DEFAULT 1.00 CHECK (min_unit_price >= 0),
  is_demo_pricing boolean NOT NULL DEFAULT true,
  notes text NOT NULL DEFAULT 'Demonstration pricing rule — replace with commercial tariffs before launch',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_pricing_rules_updated_at
  BEFORE UPDATE ON public.pricing_rules
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.volume_discounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  min_quantity integer NOT NULL CHECK (min_quantity >= 1),
  discount_percent numeric(5,2) NOT NULL CHECK (discount_percent >= 0 AND discount_percent <= 90),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, min_quantity)
);

CREATE INDEX IF NOT EXISTS idx_volume_discounts_product ON public.volume_discounts(product_id, min_quantity);

CREATE TABLE IF NOT EXISTS public.price_calculations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  configuration_snapshot jsonb NOT NULL,
  area_sq_cm numeric(12,2) NOT NULL CHECK (area_sq_cm > 0),
  quantity integer NOT NULL CHECK (quantity >= 1),
  unit_price_net numeric(12,4) NOT NULL CHECK (unit_price_net >= 0),
  discount_percent numeric(5,2) NOT NULL DEFAULT 0,
  subtotal_net numeric(12,2) NOT NULL CHECK (subtotal_net >= 0),
  tax_rate_percent numeric(5,2) NOT NULL DEFAULT 0,
  tax_amount numeric(12,2) NOT NULL CHECK (tax_amount >= 0),
  total_gross numeric(12,2) NOT NULL CHECK (total_gross >= 0),
  currency_code text NOT NULL DEFAULT 'INR',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_price_calculations_user ON public.price_calculations(user_id, created_at DESC);
