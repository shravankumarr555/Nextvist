import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseEnv } from "./env";

export function createClient(urlOverride?: string, keyOverride?: string) {
  const env = getSupabaseEnv();
  const url = urlOverride?.trim() || env.url;
  const publishableKey = keyOverride?.trim() || env.publishableKey;

  if (!url || !publishableKey || !url.startsWith("http")) {
    throw new Error(
      "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY."
    );
  }

  return createBrowserClient(url, publishableKey);
}
