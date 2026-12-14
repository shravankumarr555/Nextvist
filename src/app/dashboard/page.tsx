import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Sparkles } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { MerchantDashboardClient } from "@/components/MerchantDashboardClient";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getLanOrigin } from "@/lib/network";
import type { CustomerPass, LoyaltyProgram, Merchant } from "@/types/loyalty";

export const metadata: Metadata = {
  title: "NextVisit — Merchant Dashboard",
};

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  if (!isSupabaseConfigured()) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-zinc-950">
        <Navbar />
        <main className="mx-auto flex max-w-xl flex-1 items-center justify-center px-4 py-12">
          <div className="rounded-3xl border border-zinc-200 bg-white p-8 text-center shadow-xs">
            <h1 className="text-xl font-bold">Supabase not configured</h1>
            <p className="mt-2 text-sm text-zinc-600">
              Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
              and `SUPABASE_SECRET_KEY` to `.env.local` to enable the Merchant Dashboard.
            </p>
          </div>
        </main>
      </div>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/dashboard");
  }

  const dbClient = isSupabaseAdminConfigured() ? createAdminClient() : supabase;

  const { data: merchant } = await dbClient
    .from("merchants")
    .select("*")
    .eq("id", user.id)
    .maybeSingle<Merchant>();

  const { data: program } = await dbClient
    .from("loyalty_programs")
    .select("*")
    .eq("merchant_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<LoyaltyProgram>();

  let passes: CustomerPass[] = [];
  if (program) {
    const { data: passRows } = await dbClient
      .from("customer_passes")
      .select("*")
      .eq("program_id", program.id)
      .order("created_at", { ascending: false })
      .limit(100);
    passes = (passRows as CustomerPass[]) ?? [];
  }

  const lanOrigin = getLanOrigin(3000);
  const passRedemptions =
    (user.user_metadata?.pass_redemptions as Record<string, number> | undefined) ??
    {};

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-zinc-950">
      <Navbar />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        {!merchant || !program ? (
          <div className="mx-auto max-w-lg rounded-3xl border border-zinc-200 bg-white p-8 text-center shadow-xs">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-950 text-white">
              <Sparkles className="h-5 w-5" />
            </div>
            <h1 className="mt-4 text-2xl font-bold tracking-tight">
              Create your first loyalty card
            </h1>
            <p className="mt-2 text-sm text-zinc-600">
              You&apos;re signed in as {user.email}. Customize your stamp card in two
              minutes to generate your counter QR code.
            </p>
            <Link
              href="/start"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-zinc-950 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-zinc-800"
            >
              Open Card Builder
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <MerchantDashboardClient
            initialMerchant={merchant}
            initialProgram={program}
            initialPasses={passes}
            initialPassRedemptions={passRedemptions}
            userEmail={user.email ?? ""}
            lanOrigin={lanOrigin}
          />
        )}
      </main>
    </div>
  );
}
