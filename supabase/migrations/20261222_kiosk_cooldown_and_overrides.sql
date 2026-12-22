-- Optional schema additions if persisting cooldown & stamp audit logs in SQL tables.
-- NextVisit also stores cooldown_value, cooldown_unit, and stamp_logs in Supabase auth user_metadata as a zero-migration fallback.

ALTER TABLE IF EXISTS public.merchants
  ADD COLUMN IF NOT EXISTS cooldown_value integer NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS cooldown_unit text NOT NULL DEFAULT 'minutes'
    CHECK (cooldown_unit IN ('minutes', 'hours', 'days', 'months'));

CREATE TABLE IF NOT EXISTS public.stamp_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id uuid NOT NULL REFERENCES public.merchants(id) ON DELETE CASCADE,
  program_id uuid NOT NULL REFERENCES public.loyalty_programs(id) ON DELETE CASCADE,
  pass_id uuid NOT NULL REFERENCES public.customer_passes(id) ON DELETE CASCADE,
  source text NOT NULL DEFAULT 'staff',
  is_manual_override boolean NOT NULL DEFAULT false,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
