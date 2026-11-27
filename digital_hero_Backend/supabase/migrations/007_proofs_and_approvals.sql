-- ============================================================================
-- Migration 007: Versioned Proofs, Immutable Approval Logs & Change Requests
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.proofs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  order_item_id uuid NOT NULL REFERENCES public.order_items(id) ON DELETE CASCADE,
  version_number integer NOT NULL CHECK (version_number >= 1),
  version_label text GENERATED ALWAYS AS ('v' || version_number::text) STORED,
  status public.proof_status_type NOT NULL DEFAULT 'pending_review',
  proof_pdf_path text NOT NULL,
  proof_png_path text NOT NULL,
  design_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  approved_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (order_item_id, version_number)
);

CREATE INDEX IF NOT EXISTS idx_proofs_order ON public.proofs(order_id);
CREATE INDEX IF NOT EXISTS idx_proofs_item_status ON public.proofs(order_item_id, status);

CREATE TABLE IF NOT EXISTS public.proof_approval_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proof_id uuid NOT NULL REFERENCES public.proofs(id) ON DELETE CASCADE,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  order_item_id uuid NOT NULL REFERENCES public.order_items(id) ON DELETE CASCADE,
  actor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  actor_role text NOT NULL CHECK (actor_role IN ('customer', 'admin', 'system')),
  action public.proof_action_type NOT NULL,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_proof_approval_logs_order ON public.proof_approval_logs(order_id, created_at DESC);

-- Audit immutability guard
CREATE OR REPLACE FUNCTION public.prevent_proof_log_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Proof approval audit logs are immutable';
END;
$$;

DROP TRIGGER IF EXISTS trg_proof_logs_immutable ON public.proof_approval_logs;
CREATE TRIGGER trg_proof_logs_immutable
  BEFORE UPDATE OR DELETE ON public.proof_approval_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_proof_log_mutation();

CREATE TABLE IF NOT EXISTS public.proof_change_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proof_id uuid NOT NULL REFERENCES public.proofs(id) ON DELETE CASCADE,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  requested_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  comment text NOT NULL CHECK (char_length(trim(comment)) >= 3),
  resolved_by_proof_id uuid REFERENCES public.proofs(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_proof_change_requests_proof ON public.proof_change_requests(proof_id);
