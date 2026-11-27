-- ============================================================================
-- Migration 008: Production Jobs, Print Files, CSV Merge & Approval Gate
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.production_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  order_item_id uuid NOT NULL UNIQUE REFERENCES public.order_items(id) ON DELETE CASCADE,
  active_proof_id uuid REFERENCES public.proofs(id) ON DELETE SET NULL,
  is_unlocked boolean NOT NULL DEFAULT false,
  status public.production_job_status NOT NULL DEFAULT 'locked',
  output_directory text NOT NULL DEFAULT '',
  assigned_to uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  unlocked_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_production_jobs_order ON public.production_jobs(order_id);
CREATE INDEX IF NOT EXISTS idx_production_jobs_status ON public.production_jobs(status, is_unlocked);

CREATE TRIGGER trg_production_jobs_updated_at
  BEFORE UPDATE ON public.production_jobs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.production_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  production_job_id uuid NOT NULL REFERENCES public.production_jobs(id) ON DELETE CASCADE,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  order_item_id uuid NOT NULL REFERENCES public.order_items(id) ON DELETE CASCADE,
  file_kind text NOT NULL CHECK (file_kind IN ('print_pdf', 'print_png', 'csv_batch_zip', 'csv_row_pdf', 'csv_row_png', 'master_upload')),
  file_name text NOT NULL,
  mime_type text NOT NULL,
  size_bytes bigint NOT NULL DEFAULT 0 CHECK (size_bytes >= 0),
  storage_bucket text NOT NULL DEFAULT 'production-files',
  storage_path text NOT NULL,
  dpi integer NOT NULL DEFAULT 300,
  bleed_mm numeric(6,2) NOT NULL DEFAULT 3.00,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_production_files_job ON public.production_files(production_job_id);
CREATE INDEX IF NOT EXISTS idx_production_files_order ON public.production_files(order_id);

CREATE TABLE IF NOT EXISTS public.pipeline_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  from_status public.order_pipeline_status,
  to_status public.order_pipeline_status NOT NULL,
  actor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pipeline_events_order ON public.pipeline_events(order_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.csv_uploads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  order_item_id uuid REFERENCES public.order_items(id) ON DELETE SET NULL,
  template_id uuid REFERENCES public.templates(id) ON DELETE SET NULL,
  file_name text NOT NULL,
  storage_path text NOT NULL,
  row_count integer NOT NULL DEFAULT 0 CHECK (row_count >= 0),
  headers jsonb NOT NULL DEFAULT '[]'::jsonb,
  validation_errors jsonb NOT NULL DEFAULT '[]'::jsonb,
  status public.csv_job_status NOT NULL DEFAULT 'validated',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_csv_uploads_order ON public.csv_uploads(order_id);

CREATE TRIGGER trg_csv_uploads_updated_at
  BEFORE UPDATE ON public.csv_uploads
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.csv_merge_outputs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  csv_upload_id uuid NOT NULL REFERENCES public.csv_uploads(id) ON DELETE CASCADE,
  production_job_id uuid NOT NULL REFERENCES public.production_jobs(id) ON DELETE CASCADE,
  row_index integer NOT NULL CHECK (row_index >= 1),
  row_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  pdf_storage_path text NOT NULL,
  png_storage_path text NOT NULL,
  status text NOT NULL DEFAULT 'generated' CHECK (status IN ('generated', 'failed')),
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (csv_upload_id, row_index)
);

-- Database-Level Approval Gate (§08):
-- Prevents any order from entering PRODUCTION or COMPLETED until payment clears
-- AND every production job holds an approved active proof.
CREATE OR REPLACE FUNCTION public.enforce_proof_approval_gate()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  locked_jobs integer;
BEGIN
  IF NEW.pipeline_status IN ('PRODUCTION', 'COMPLETED')
     AND NEW.pipeline_status IS DISTINCT FROM OLD.pipeline_status THEN
    IF NEW.payment_status IS DISTINCT FROM 'paid' THEN
      RAISE EXCEPTION 'Approval Gate: Order % must be paid before entering %', NEW.order_number, NEW.pipeline_status;
    END IF;

    SELECT count(*) INTO locked_jobs
    FROM public.production_jobs pj
    WHERE pj.order_id = NEW.id
      AND (
        pj.is_unlocked = false
        OR pj.active_proof_id IS NULL
        OR NOT EXISTS (
          SELECT 1 FROM public.proofs p
          WHERE p.id = pj.active_proof_id AND p.status = 'approved'
        )
      );

    IF locked_jobs > 0 THEN
      RAISE EXCEPTION 'Approval Gate: % production job(s) on % lack an approved proof', locked_jobs, NEW.order_number;
    END IF;
  END IF;

  IF NEW.pipeline_status = 'COMPLETED' AND OLD.pipeline_status IS DISTINCT FROM 'COMPLETED' THEN
    NEW.completed_at = COALESCE(NEW.completed_at, now());
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orders_approval_gate ON public.orders;
CREATE TRIGGER trg_orders_approval_gate
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.enforce_proof_approval_gate();
