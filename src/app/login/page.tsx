import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { LoginClient } from "@/components/LoginClient";
import { getSiteUrl } from "@/lib/site";
import { resolveUserMerchantMembership } from "@/lib/multistore";
import { getSupabaseEnv, isSupabaseConfigured } from "@/lib/supabase/env";
import { createSafeClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "NextVisit — Log in",
};

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; mode?: string }>;
}) {
  const params = await searchParams;
  const nextPath = params.next || "/dashboard";
  const initialMode =
    params.mode === "signup"
      ? "signup"
      : params.mode === "forgot"
      ? "forgot"
      : "login";
  const supabaseConfigured = isSupabaseConfigured();
  const { url, publishableKey } = getSupabaseEnv();
  const siteUrl = getSiteUrl();

  try {
    const supabase = await createSafeClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        await resolveUserMerchantMembership(user.id, user.email ?? "");
        redirect(nextPath);
      }
    }
  } catch {
    // Allow rendering login form if session check errors
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#111827]">
      <Navbar variant="light" />
      <main className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6">
        <LoginClient
          nextPath={nextPath}
          initialMode={initialMode}
          siteUrl={siteUrl}
          supabaseConfigured={supabaseConfigured}
          supabaseUrl={url}
          supabasePublishableKey={publishableKey}
        />
      </main>
    </div>
  );
}
