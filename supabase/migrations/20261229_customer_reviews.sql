-- Customer Reviews Table for NextVisit
-- Stores both public Google Review prompt submissions (3-5 stars) and private feedback (1-2 stars),
-- strictly scoped to merchant_id, program_id, pass_id, and branch location_id.

CREATE TABLE IF NOT EXISTS public.customer_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id uuid NOT NULL REFERENCES public.merchants(id) ON DELETE CASCADE,
  program_id uuid REFERENCES public.loyalty_programs(id) ON DELETE SET NULL,
  pass_id uuid REFERENCES public.customer_passes(id) ON DELETE SET NULL,
  location_id uuid REFERENCES public.locations(id) ON DELETE SET NULL,
  rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment text NOT NULL DEFAULT '',
  customer_name text,
  customer_phone text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_customer_reviews_merchant_id
  ON public.customer_reviews (merchant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_customer_reviews_location_id
  ON public.customer_reviews (location_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_customer_reviews_pass_id
  ON public.customer_reviews (pass_id);
