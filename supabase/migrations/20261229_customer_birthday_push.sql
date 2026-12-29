-- Optional Customer Date of Birth and Birthday Push Deduplication
-- Run this in your Supabase SQL Editor

ALTER TABLE IF EXISTS public.customer_passes
  ADD COLUMN IF NOT EXISTS date_of_birth date,
  ADD COLUMN IF NOT EXISTS last_birthday_push_year integer;

CREATE INDEX IF NOT EXISTS idx_customer_passes_dob
  ON public.customer_passes (date_of_birth)
  WHERE date_of_birth IS NOT NULL;
