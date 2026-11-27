
CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'orientation_type') THEN
    CREATE TYPE public.orientation_type AS ENUM ('landscape', 'portrait', 'square');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'design_mode_type') THEN
    CREATE TYPE public.design_mode_type AS ENUM ('template', 'upload');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'order_pipeline_status') THEN
    CREATE TYPE public.order_pipeline_status AS ENUM (
      'QUOTE',
      'ORDER',
      'ARTWORK',
      'PROOF',
      'PRODUCTION',
      'COMPLETED'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_status_type') THEN
    CREATE TYPE public.payment_status_type AS ENUM (
      'unpaid',
      'pending',
      'paid',
      'refunded',
      'failed'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'proof_status_type') THEN
    CREATE TYPE public.proof_status_type AS ENUM (
      'pending_review',
      'changes_requested',
      'approved',
      'superseded'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'proof_action_type') THEN
    CREATE TYPE public.proof_action_type AS ENUM (
      'generated',
      'submitted',
      'change_requested',
      'approved'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'production_job_status') THEN
    CREATE TYPE public.production_job_status AS ENUM (
      'locked',
      'ready',
      'processing',
      'completed',
      'failed'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'csv_job_status') THEN
    CREATE TYPE public.csv_job_status AS ENUM (
      'validated',
      'processing',
      'completed',
      'failed'
    );
  END IF;
END$$;

CREATE SEQUENCE IF NOT EXISTS public.order_number_seq START 1;
CREATE SEQUENCE IF NOT EXISTS public.invoice_number_seq START 1;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.next_order_number()
RETURNS text
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN 'DH-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.order_number_seq')::text, 5, '0');
END;
$$;

CREATE OR REPLACE FUNCTION public.next_invoice_number()
RETURNS text
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN 'INV-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.invoice_number_seq')::text, 5, '0');
END;
$$;
