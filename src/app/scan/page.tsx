import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { StaffScannerClient } from "@/components/StaffScannerClient";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/supabase/env";
import { createSafeClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Merchant } from "@/types/loyalty";

export const metadata: Metadata = {
  title: "NextVisit — Staff QR Scanner",
};

export const dynamic = "force-dynamic";

export default async function ScanPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;

  const supabase = await createSafeClient();
  if (!isSupabaseConfigured() || !supabase) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-zinc-950">
        <Navbar />
        <main className="mx-auto flex max-w-xl flex-1 items-center justify-center px-4 py-12">
          <div className="rounded-3xl border border-zinc-200 bg-white p-8 text-center">
            <h1 className="text-xl font-bold">Supabase not configured</h1>
            <p className="mt-2 text-sm text-zinc-600">
              Add your Supabase credentials to `.env.local` to use the Staff Scanner.
            </p>
          </div>
        </main>
      </div>
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/scan");
  }

  const dbClient = isSupabaseAdminConfigured() ? createAdminClient() : supabase;
  const { data: merchant } = await dbClient
    .from("merchants")
    .select("shop_name")
    .eq("id", user.id)
    .maybeSingle<Pick<Merchant, "shop_name">>();

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-zinc-950">
      <Navbar />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <StaffScannerClient
          initialQuery={q}
          shopName={merchant?.shop_name ?? null}
        />
      </main>
    </div>
  );
}
