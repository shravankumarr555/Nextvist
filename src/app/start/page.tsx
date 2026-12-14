import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { StartFlowClient } from "@/components/StartFlowClient";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "NextVisit — Create your digital loyalty card",
};

export const dynamic = "force-dynamic";

export default async function StartPage() {
  const supabaseConfigured = isSupabaseConfigured();
  let initialLoggedIn = false;
  let initialEmail: string | null = null;

  if (supabaseConfigured) {
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      initialLoggedIn = Boolean(user);
      initialEmail = user?.email ?? null;
    } catch {
      initialLoggedIn = false;
    }
  }

  return (
    <div className="relative min-h-screen flex flex-col overflow-hidden bg-[#06080F] text-white">
      {/* Ambient Radial Orbs + Futuristic Grid */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="futuristic-grid absolute inset-0 opacity-85" />
        <div className="absolute -left-24 top-12 h-[420px] w-[420px] rounded-full bg-indigo-600/20 blur-[130px]" />
        <div className="absolute right-0 top-32 h-[380px] w-[380px] rounded-full bg-cyan-500/15 blur-[130px]" />
      </div>

      <Navbar variant="dark" />
      <main className="relative mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <StartFlowClient
          initialLoggedIn={initialLoggedIn}
          initialEmail={initialEmail}
          supabaseConfigured={supabaseConfigured}
        />
      </main>
    </div>
  );
}
