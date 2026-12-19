import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { ResetPasswordClient } from "@/components/ResetPasswordClient";
import { getSupabaseEnv, isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "NextVisit — Reset password",
};

export const dynamic = "force-dynamic";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const supabaseConfigured = isSupabaseConfigured();
  const { url, publishableKey } = getSupabaseEnv();

  return (
    <div className="min-h-screen flex flex-col bg-[#E6E3DD] text-[#18181B]">
      <Navbar variant="warm" />
      <main className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6">
        <ResetPasswordClient
          supabaseConfigured={supabaseConfigured}
          supabaseUrl={url}
          supabasePublishableKey={publishableKey}
          initialError={params.error ?? null}
        />
      </main>
    </div>
  );
}
