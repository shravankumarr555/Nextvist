-- Web Push subscriptions table for NextVisit (Android Chrome & iOS Home-Screen PWA lock-screen alerts)
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id uuid NOT NULL REFERENCES public.merchants(id) ON DELETE CASCADE,
  card_id uuid NOT NULL REFERENCES public.loyalty_programs(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customer_passes(id) ON DELETE CASCADE,
  pass_id uuid REFERENCES public.customer_passes(id) ON DELETE CASCADE,
  location_id uuid REFERENCES public.locations(id) ON DELETE SET NULL,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_merchant_card
  ON public.push_subscriptions (merchant_id, card_id);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_customer
  ON public.push_subscriptions (customer_id);
