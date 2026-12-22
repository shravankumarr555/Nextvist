const CLOUDFLARE_CONTEXT_SYMBOL = Symbol.for("__cloudflare-context__");

interface CloudflareContextLike {
  env?: Record<string, unknown>;
}

function stripWrappingQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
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
      return stripWrappingQuotes(cfVal);
    }
  } catch {
    // Ignore global context lookup errors outside Cloudflare Workers
  }

  if (typeof process !== "undefined" && process.env) {
    const runtimeVal = process.env[key]?.trim();
    if (runtimeVal) {
      return stripWrappingQuotes(runtimeVal);
    }
  }

  return buildTimeValue ? stripWrappingQuotes(buildTimeValue) : "";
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
  const anonKey = getRuntimeEnvVar(
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
  const serviceRoleKey = getRuntimeEnvVar(
    "SUPABASE_SERVICE_ROLE_KEY",
    process.env.SUPABASE_SERVICE_ROLE_KEY
  );
  const legacySecretKey = getRuntimeEnvVar(
    "SUPABASE_SECRET_KEY",
    process.env.SUPABASE_SECRET_KEY
  );

  const isNotPublicKey = (k: string) =>
    Boolean(k) && k !== publishableKey && k !== anonKey;

  let secretKey = "";
  let secretKeySource:
    | "SUPABASE_SERVICE_ROLE_KEY"
    | "SUPABASE_SECRET_KEY"
    | "none" = "none";

  if (isValidAdminKey(serviceRoleKey) && isNotPublicKey(serviceRoleKey)) {
    secretKey = serviceRoleKey;
    secretKeySource = "SUPABASE_SERVICE_ROLE_KEY";
  } else if (
    isValidAdminKey(legacySecretKey) &&
    isNotPublicKey(legacySecretKey)
  ) {
    secretKey = legacySecretKey;
    secretKeySource = "SUPABASE_SECRET_KEY";
  } else if (isNotPublicKey(serviceRoleKey)) {
    secretKey = serviceRoleKey;
    secretKeySource = "SUPABASE_SERVICE_ROLE_KEY";
  } else if (isNotPublicKey(legacySecretKey)) {
    secretKey = legacySecretKey;
    secretKeySource = "SUPABASE_SECRET_KEY";
  }

  return {
    url,
    publishableKey,
    anonKey,
    secretKey,
    secretKeySource,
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
  const { secretKey, publishableKey, anonKey } = getSupabaseEnv();
  return (
    isSupabaseConfigured() &&
    isValidAdminKey(secretKey) &&
    secretKey !== publishableKey &&
    secretKey !== anonKey
  );
}
