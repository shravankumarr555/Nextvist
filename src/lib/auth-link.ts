import type { EmailOtpType } from "@supabase/supabase-js";
import { getSupabaseEnv, isSupabaseConfigured } from "@/lib/supabase/env";
import { createSafeClient } from "@/lib/supabase/server";

export interface PasswordLinkSearchParams {
  error?: string;
  code?: string;
  token_hash?: string;
  type?: string;
}

export interface PasswordPageAuthState {
  supabaseConfigured: boolean;
  supabaseUrl: string;
  supabasePublishableKey: string;
  initialError: string | null;
  initialHasSession: boolean | null;
  initialUserEmail: string | null;
  isInviteType: boolean;
}

export async function resolvePasswordPageAuthState(
  params: PasswordLinkSearchParams
): Promise<PasswordPageAuthState> {
  const supabaseConfigured = isSupabaseConfigured();
  const { url, publishableKey } = getSupabaseEnv();

  let initialError: string | null = params.error ?? null;
  let initialHasSession: boolean | null = null;
  let initialUserEmail: string | null = null;

  try {
    const supabase = await createSafeClient();
    if (supabase) {
      if (params.code) {
        const { error: codeErr } = await supabase.auth.exchangeCodeForSession(
          params.code
        );
        if (codeErr) {
          initialError = initialError ?? "expired";
        }
      } else if (params.token_hash && params.type) {
        const { error: otpErr } = await supabase.auth.verifyOtp({
          type: params.type as EmailOtpType,
          token_hash: params.token_hash,
        });
        if (otpErr) {
          initialError = initialError ?? "expired";
        }
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        initialHasSession = true;
        initialUserEmail = user.email ?? null;
      }
    }
  } catch {
    // Allow client-side hash fragment session handling (#access_token=...&type=invite)
  }

  return {
    supabaseConfigured,
    supabaseUrl: url,
    supabasePublishableKey: publishableKey,
    initialError,
    initialHasSession,
    initialUserEmail,
    isInviteType: params.type === "invite",
  };
}
