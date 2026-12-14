import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getSupabaseEnv, isSupabaseAdminConfigured } from "./env";

export function createAdminClient() {
  if (!isSupabaseAdminConfigured()) {
    throw new Error(
      "Supabase admin credentials are not configured. Add SUPABASE_SECRET_KEY to .env.local."
    );
  }

  const { url, secretKey } = getSupabaseEnv();

  return createSupabaseClient(url, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
