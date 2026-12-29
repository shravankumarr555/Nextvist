-- Add pass_id and location_id columns to push_subscriptions for per-pass and per-location Web Push targeting
ALTER TABLE IF EXISTS public.push_subscriptions
  ADD COLUMN IF NOT EXISTS pass_id uuid REFERENCES public.customer_passes(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS location_id uuid REFERENCES public.locations(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_pass_id
  ON public.push_subscriptions (pass_id);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_location_id
  ON public.push_subscriptions (location_id);
