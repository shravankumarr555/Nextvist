export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? "";
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim() ?? "";

  return {
    url,
    publishableKey,
    secretKey,
  };
}

export function isSupabaseConfigured(): boolean {
  const { url, publishableKey } = getSupabaseEnv();
  return (
    Boolean(url) &&
    Boolean(publishableKey) &&
    url.startsWith("http") &&
    !url.includes("your-project-ref") &&
    !url.includes("your_supabase_project_url") &&
    !publishableKey.includes("your_supabase_publishable_key")
  );
}

export function isSupabaseAdminConfigured(): boolean {
  const { secretKey } = getSupabaseEnv();
  return (
    isSupabaseConfigured() &&
    Boolean(secretKey) &&
    (secretKey.startsWith("sb_secret_") || secretKey.startsWith("eyJ"))
  );
}
