function readRuntimeOrBuildEnv(
  prefix: string,
  suffix: string,
  buildTimeValue: string | undefined
): string {
  if (typeof process !== "undefined" && process.env) {
    const key = `${prefix}${suffix}`;
    const runtimeVal = process.env[key]?.trim();
    if (runtimeVal) {
      return runtimeVal;
    }
  }
  return buildTimeValue?.trim() ?? "";
}

export function getSupabaseEnv() {
  const url = readRuntimeOrBuildEnv(
    "NEXT_PUBLIC_",
    "SUPABASE_URL",
    process.env.NEXT_PUBLIC_SUPABASE_URL
  );
  const publishableKey = readRuntimeOrBuildEnv(
    "NEXT_PUBLIC_",
    "SUPABASE_PUBLISHABLE_KEY",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  );
  const secretKey = readRuntimeOrBuildEnv(
    "SUPABASE_",
    "SECRET_KEY",
    process.env.SUPABASE_SECRET_KEY
  );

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
