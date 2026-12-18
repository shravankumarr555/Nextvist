import { getRuntimeEnvVar } from "@/lib/supabase/env";

export const PRODUCTION_SITE_URL = "https://nextvisit.co.in";

/**
 * Resolves the canonical public site URL.
 * Uses NEXT_PUBLIC_SITE_URL (or NEXT_PUBLIC_APP_URL) when set,
 * and defaults to https://nextvisit.co.in in production.
 */
export function getSiteUrl(): string {
  const configured =
    getRuntimeEnvVar(
      "NEXT_PUBLIC_SITE_URL",
      process.env.NEXT_PUBLIC_SITE_URL
    ) ||
    getRuntimeEnvVar("NEXT_PUBLIC_APP_URL", process.env.NEXT_PUBLIC_APP_URL);

  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, "");
  }

  return process.env.NODE_ENV === "production"
    ? PRODUCTION_SITE_URL
    : "http://localhost:3000";
}
