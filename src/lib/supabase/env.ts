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

export function getSupabaseEnv() {
  const url = getRuntimeEnvVar(
    "NEXT_PUBLIC_SUPABASE_URL",
    process.env.NEXT_PUBLIC_SUPABASE_URL
  );
  const publishableKey = getRuntimeEnvVar(
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  );
  const secretKey = getRuntimeEnvVar(
    "SUPABASE_SECRET_KEY",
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
