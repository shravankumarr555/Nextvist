import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { ResetPasswordClient } from "@/components/ResetPasswordClient";
import {
  resolvePasswordPageAuthState,
  type PasswordLinkSearchParams,
} from "@/lib/auth-link";

export const metadata: Metadata = {
  title: "NextVisit — Reset password",
};

export const dynamic = "force-dynamic";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<PasswordLinkSearchParams>;
}) {
  const params = await searchParams;
  const authState = await resolvePasswordPageAuthState(params);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#111827]">
      <Navbar variant="light" />
      <main className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6">
        <ResetPasswordClient
          supabaseConfigured={authState.supabaseConfigured}
          supabaseUrl={authState.supabaseUrl}
          supabasePublishableKey={authState.supabasePublishableKey}
          initialError={authState.initialError}
          initialHasSession={authState.initialHasSession}
          initialIsInvite={authState.isInviteType}
          initialUserEmail={authState.initialUserEmail}
        />
      </main>
    </div>
  );
}
