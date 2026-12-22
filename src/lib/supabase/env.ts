const CLOUDFLARE_CONTEXT_SYMBOL = Symbol.for("__cloudflare-context__");

interface CloudflareContextLike {
  env?: Record<string, unknown>;
}

export function getRuntimeEnvVar(
  key: string,
  buildTimeValue?: string
): string {
  try {
    const cfContext = (
      globalThis as Record<symbol, CloudflareContextLike | undefined>
    )[CLOUDFLARE_CONTEXT_SYMBOL];
    const cfVal = cfContext?.env?.[key];
    if (typeof cfVal === "string" && cfVal.trim()) {
      return cfVal.trim();
    }
  } catch {
    // Ignore global context lookup errors outside Cloudflare Workers
  }

  if (typeof process !== "undefined" && process.env) {
    const runtimeVal = process.env[key]?.trim();
    if (runtimeVal) {
      return runtimeVal;
    }
  }

  return buildTimeValue?.trim() ?? "";
}

function isValidAdminKey(value: string): boolean {
  return (
    Boolean(value) && (value.startsWith("sb_secret_") || value.startsWith("eyJ"))
  );
}

export function getSupabaseEnv() {
  const url = getRuntimeEnvVar(
    "NEXT_PUBLIC_SUPABASE_URL",
    process.env.NEXT_PUBLIC_SUPABASE_URL
  );
  const publishableKey = getRuntimeEnvVar(
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  );
  const serviceRoleKey = getRuntimeEnvVar(
    "SUPABASE_SERVICE_ROLE_KEY",
    process.env.SUPABASE_SERVICE_ROLE_KEY
  );
  const legacySecretKey = getRuntimeEnvVar(
    "SUPABASE_SECRET_KEY",
    process.env.SUPABASE_SECRET_KEY
  );
  const secretKey = isValidAdminKey(serviceRoleKey)
    ? serviceRoleKey
    : isValidAdminKey(legacySecretKey)
    ? legacySecretKey
    : serviceRoleKey || legacySecretKey;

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
  return isSupabaseConfigured() && isValidAdminKey(secretKey);
}
