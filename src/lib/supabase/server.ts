import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseEnv, isSupabaseConfigured } from "./env";

async function getSafeCookieStore() {
  try {
    return await cookies();
  } catch {
    return null;
  }
}

export async function createSafeClient() {
  if (!isSupabaseConfigured()) {
    return null;
  }

  try {
    const { url, publishableKey } = getSupabaseEnv();
    const cookieStore = await getSafeCookieStore();

    return createServerClient(url, publishableKey, {
      cookies: {
        getAll() {
          try {
            return cookieStore?.getAll() ?? [];
          } catch {
            return [];
          }
        },
        setAll(cookiesToSet) {
          if (!cookieStore) return;
          try {
            const isDev = process.env.NODE_ENV !== "production";
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, {
                ...options,
                ...(isDev ? { secure: false } : {}),
              })
            );
          } catch {
            // Called from a Server Component where setting cookies is not allowed.
          }
        },
      },
    });
  } catch {
    return null;
  }
}

export async function createClient() {
  const client = await createSafeClient();
  if (!client) {
    throw new Error(
      "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY."
    );
  }
  return client;
}
