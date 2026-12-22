import type { Metadata } from "next";
import type { EmailOtpType } from "@supabase/supabase-js";
import { Navbar } from "@/components/Navbar";
import { ResetPasswordClient } from "@/components/ResetPasswordClient";
import { getSupabaseEnv, isSupabaseConfigured } from "@/lib/supabase/env";
import { createSafeClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "NextVisit — Create or Reset Password",
};

export const dynamic = "force-dynamic";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    code?: string;
    token_hash?: string;
    type?: string;
  }>;
}) {
  const params = await searchParams;
  const supabaseConfigured = isSupabaseConfigured();
  const { url, publishableKey } = getSupabaseEnv();

  let initialError: string | null = params.error ?? null;
  let initialHasSession: boolean | null = null;
  let initialUserEmail: string | null = null;
  const initialIsInvite = params.type === "invite";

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
    // Allow client-side hash fragment session handling (e.g. #access_token=...&type=invite)
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#E6E3DD] text-[#18181B]">
      <Navbar variant="warm" />
      <main className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6">
        <ResetPasswordClient
          supabaseConfigured={supabaseConfigured}
          supabaseUrl={url}
          supabasePublishableKey={publishableKey}
          initialError={initialError}
          initialHasSession={initialHasSession}
          initialIsInvite={initialIsInvite}
          initialUserEmail={initialUserEmail}
        />
      </main>
    </div>
  );
}
