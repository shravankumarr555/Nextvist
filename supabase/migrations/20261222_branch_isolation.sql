-- Strict Branch-Level Data Isolation Migration for NextVisit
-- Adds location_id to loyalty_programs, customer_passes, stamp_events, and stamp_logs,
-- and safely backfills existing single-store records to each merchant's default Main Store.

-- 1. Add location_id columns safely
ALTER TABLE IF EXISTS public.loyalty_programs
  ADD COLUMN IF NOT EXISTS location_id uuid REFERENCES public.locations(id) ON DELETE SET NULL;

ALTER TABLE IF EXISTS public.customer_passes
  ADD COLUMN IF NOT EXISTS location_id uuid REFERENCES public.locations(id) ON DELETE SET NULL;

ALTER TABLE IF EXISTS public.stamp_events
  ADD COLUMN IF NOT EXISTS location_id uuid REFERENCES public.locations(id) ON DELETE SET NULL;

ALTER TABLE IF EXISTS public.stamp_logs
  ADD COLUMN IF NOT EXISTS location_id uuid REFERENCES public.locations(id) ON DELETE SET NULL;

-- 2. Indexes for fast branch-scoped dashboard & scanner queries
CREATE INDEX IF NOT EXISTS idx_loyalty_programs_merchant_location
  ON public.loyalty_programs (merchant_id, location_id);

CREATE INDEX IF NOT EXISTS idx_customer_passes_program_location
  ON public.customer_passes (program_id, location_id);

CREATE INDEX IF NOT EXISTS idx_customer_passes_location_id
  ON public.customer_passes (location_id);

CREATE INDEX IF NOT EXISTS idx_stamp_events_location_id
  ON public.stamp_events (location_id);

-- 3. Ensure every existing merchant has a default Main Store location
WITH numbered_merchants AS (
  SELECT
    m.id AS merchant_id,
    1000 + ROW_NUMBER() OVER (ORDER BY m.created_at, m.id) AS code_num
  FROM public.merchants m
  WHERE NOT EXISTS (
    SELECT 1 FROM public.locations l WHERE l.merchant_id = m.id
  )
)
INSERT INTO public.locations (merchant_id, store_code, name, is_default)
SELECT
  merchant_id,
  'NV-' || code_num::text,
  'Main Store',
  true
FROM numbered_merchants
ON CONFLICT (store_code) DO NOTHING;

-- 4. Backfill loyalty_programs.location_id to each merchant's default Main Store
WITH default_locations AS (
  SELECT DISTINCT ON (merchant_id)
    merchant_id,
    id AS location_id
  FROM public.locations
  ORDER BY merchant_id, is_default DESC, created_at ASC
)
UPDATE public.loyalty_programs lp
SET location_id = dl.location_id
FROM default_locations dl
WHERE lp.merchant_id = dl.merchant_id
  AND lp.location_id IS NULL;

-- 5. Backfill customer_passes.location_id from their loyalty_program's location_id
UPDATE public.customer_passes cp
SET location_id = lp.location_id
FROM public.loyalty_programs lp
WHERE cp.program_id = lp.id
  AND cp.location_id IS NULL
  AND lp.location_id IS NOT NULL;

-- 6. Backfill stamp_events.location_id from customer_passes / loyalty_programs
UPDATE public.stamp_events se
SET location_id = COALESCE(cp.location_id, lp.location_id)
FROM public.customer_passes cp
JOIN public.loyalty_programs lp ON lp.id = cp.program_id
WHERE se.pass_id = cp.id
  AND se.location_id IS NULL;

-- 7. Backfill stamp_logs.location_id if stamp_logs table exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'stamp_logs'
  ) THEN
    EXECUTE '
      UPDATE public.stamp_logs sl
      SET location_id = COALESCE(cp.location_id, lp.location_id)
      FROM public.customer_passes cp
      JOIN public.loyalty_programs lp ON lp.id = cp.program_id
      WHERE sl.pass_id = cp.id
        AND sl.location_id IS NULL
    ';
  END IF;
END $$;
