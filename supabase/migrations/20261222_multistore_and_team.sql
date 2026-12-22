-- Multi-Store & Team Support Migration for NextVisit
-- Safe to run on existing single-store Supabase projects.

-- 1. Plan-gating columns on merchants
ALTER TABLE IF EXISTS public.merchants
  ADD COLUMN IF NOT EXISTS is_multi_store_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS max_locations integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS extra_locations_count integer NOT NULL DEFAULT 0;

-- 2. Locations (branches) table with unique human-readable store_code (e.g. NV-1001)
CREATE TABLE IF NOT EXISTS public.locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id uuid NOT NULL REFERENCES public.merchants(id) ON DELETE CASCADE,
  store_code text NOT NULL UNIQUE,
  name text NOT NULL,
  address text,
  google_review_url text,
  kiosk_pin text,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_locations_merchant_id
  ON public.locations (merchant_id);

-- 3. Store team members table (owner / manager / staff)
CREATE TABLE IF NOT EXISTS public.store_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id uuid NOT NULL REFERENCES public.merchants(id) ON DELETE CASCADE,
  location_id uuid REFERENCES public.locations(id) ON DELETE SET NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  email text NOT NULL,
  role text NOT NULL CHECK (role IN ('owner', 'manager', 'staff')),
  status text NOT NULL DEFAULT 'invited' CHECK (status IN ('invited', 'active')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (merchant_id, email)
);

CREATE INDEX IF NOT EXISTS idx_store_members_merchant_id
  ON public.store_members (merchant_id);

CREATE INDEX IF NOT EXISTS idx_store_members_user_id
  ON public.store_members (user_id);

CREATE INDEX IF NOT EXISTS idx_store_members_email
  ON public.store_members (lower(email));

-- 4. Track branch location_id on stamp_logs / stamp_events
ALTER TABLE IF EXISTS public.stamp_logs
  ADD COLUMN IF NOT EXISTS location_id uuid REFERENCES public.locations(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS public.stamp_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id uuid NOT NULL REFERENCES public.merchants(id) ON DELETE CASCADE,
  program_id uuid NOT NULL REFERENCES public.loyalty_programs(id) ON DELETE CASCADE,
  pass_id uuid NOT NULL REFERENCES public.customer_passes(id) ON DELETE CASCADE,
  location_id uuid REFERENCES public.locations(id) ON DELETE SET NULL,
  event_type text NOT NULL DEFAULT 'stamp' CHECK (event_type IN ('stamp', 'redeem')),
  source text NOT NULL DEFAULT 'staff',
  is_manual_override boolean NOT NULL DEFAULT false,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_stamp_events_merchant_location
  ON public.stamp_events (merchant_id, location_id);

-- 5. Backfill default "Main Store" location for all existing single-store merchants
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
