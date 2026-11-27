-- ============================================================================
-- Migration 006: Transactional Orders, Configurations, Payments & Invoices
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE DEFAULT public.next_order_number(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  organization_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL,
  pipeline_status public.order_pipeline_status NOT NULL DEFAULT 'QUOTE',
  payment_status public.payment_status_type NOT NULL DEFAULT 'unpaid',
  is_archived boolean NOT NULL DEFAULT false,
  currency_code text NOT NULL DEFAULT 'INR',
  tax_label text NOT NULL DEFAULT 'GST',
  tax_rate_percent numeric(5,2) NOT NULL DEFAULT 18.00,
  subtotal_net numeric(12,2) NOT NULL DEFAULT 0.00 CHECK (subtotal_net >= 0),
  discount_amount numeric(12,2) NOT NULL DEFAULT 0.00 CHECK (discount_amount >= 0),
  tax_amount numeric(12,2) NOT NULL DEFAULT 0.00 CHECK (tax_amount >= 0),
  total_gross numeric(12,2) NOT NULL DEFAULT 0.00 CHECK (total_gross >= 0),
  shipping_address jsonb NOT NULL DEFAULT '{}'::jsonb,
  billing_address jsonb NOT NULL DEFAULT '{}'::jsonb,
  customer_notes text NOT NULL DEFAULT '',
  internal_notes text NOT NULL DEFAULT '',
  xero_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  paid_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_orders_user ON public.orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(pipeline_status, is_archived);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);

CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  division_slug text NOT NULL,
  product_name_snapshot text NOT NULL,
  saved_design_id uuid REFERENCES public.saved_designs(id) ON DELETE SET NULL,
  template_id uuid REFERENCES public.templates(id) ON DELETE SET NULL,
  uploaded_artwork_id uuid REFERENCES public.uploaded_artworks(id) ON DELETE SET NULL,
  design_mode public.design_mode_type NOT NULL DEFAULT 'template',
  quantity integer NOT NULL CHECK (quantity >= 1),
  unit_price_net numeric(12,4) NOT NULL CHECK (unit_price_net >= 0),
  discount_percent numeric(5,2) NOT NULL DEFAULT 0 CHECK (discount_percent >= 0),
  line_subtotal_net numeric(12,2) NOT NULL CHECK (line_subtotal_net >= 0),
  line_tax_amount numeric(12,2) NOT NULL CHECK (line_tax_amount >= 0),
  line_total_gross numeric(12,2) NOT NULL CHECK (line_total_gross >= 0),
  design_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_division ON public.order_items(division_slug);

CREATE TRIGGER trg_order_items_updated_at
  BEFORE UPDATE ON public.order_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.order_configurations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_item_id uuid NOT NULL UNIQUE REFERENCES public.order_items(id) ON DELETE CASCADE,
  width_mm numeric(8,2) NOT NULL CHECK (width_mm > 0),
  height_mm numeric(8,2) NOT NULL CHECK (height_mm > 0),
  orientation public.orientation_type NOT NULL DEFAULT 'landscape',
  material_code text NOT NULL,
  material_name text NOT NULL,
  finish_code text NOT NULL DEFAULT 'none',
  finish_name text NOT NULL DEFAULT 'Standard',
  bleed_mm numeric(6,2) NOT NULL DEFAULT 3.00,
  safe_margin_mm numeric(6,2) NOT NULL DEFAULT 4.00,
  output_dpi integer NOT NULL DEFAULT 300,
  raw_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'dev_mock' CHECK (provider IN ('stripe', 'dev_mock')),
  provider_session_id text,
  provider_payment_intent_id text,
  amount_gross numeric(12,2) NOT NULL CHECK (amount_gross >= 0),
  currency_code text NOT NULL DEFAULT 'INR',
  status public.payment_status_type NOT NULL DEFAULT 'pending',
  raw_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payments_order ON public.payments(order_id);

CREATE TRIGGER trg_payments_updated_at
  BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  invoice_number text NOT NULL UNIQUE DEFAULT public.next_invoice_number(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  currency_code text NOT NULL DEFAULT 'INR',
  subtotal_net numeric(12,2) NOT NULL,
  tax_amount numeric(12,2) NOT NULL,
  total_gross numeric(12,2) NOT NULL,
  storage_path text NOT NULL,
  issued_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_invoices_user ON public.invoices(user_id, issued_at DESC);
