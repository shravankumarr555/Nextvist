import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getRuntimeEnvVar } from "@/lib/supabase/env";

export function getGoogleMapsServerKey(): string {
  try {
    const cf = getCloudflareContext();
    const envObj = cf?.env as Record<string, unknown> | undefined;
    const raw = envObj?.GOOGLE_MAPS_API_KEY;
    if (typeof raw === "string" && raw.trim()) {
      return raw.trim().replace(/^['"]|['"]$/g, "").trim();
    }
  } catch {
    // Outside Cloudflare Workers runtime
  }

  return getRuntimeEnvVar(
    "GOOGLE_MAPS_API_KEY",
    process.env.GOOGLE_MAPS_API_KEY
  );
}

export function buildGoogleReviewWriteUrl(placeId: string): string {
  const cleanId = placeId.trim();
  if (!cleanId) return "";
  return `https://search.google.com/local/writereview?placeid=${encodeURIComponent(
    cleanId
  )}`;
}
