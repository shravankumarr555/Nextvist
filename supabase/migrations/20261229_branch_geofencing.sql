-- NextVisit Branch Geofencing (Free Wallet-Based Nearby Alerts)
-- Run this in your Supabase SQL Editor

alter table public.locations
  add column if not exists latitude double precision,
  add column if not exists longitude double precision,
  add column if not exists geofence_message text;
