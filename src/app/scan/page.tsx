import { cookies } from "next/headers";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { StaffScannerClient } from "@/components/StaffScannerClient";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/supabase/env";
import { createSafeClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { resolveUserMerchantMembership } from "@/lib/multistore";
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
      <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#111827]">
        <Navbar variant="light" />
        <main className="mx-auto flex max-w-xl flex-1 items-center justify-center px-4 py-12">
          <div className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-8 text-center">
            <h1 className="text-xl font-bold text-[#111827]">Supabase not configured</h1>
            <p className="mt-2 text-sm text-[#4B5563]">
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

  const membership = await resolveUserMerchantMembership(
    user.id,
    user.email ?? ""
  );
  const merchantOwnerId = membership?.merchantId ?? user.id;
  const role = membership?.role ?? "owner";

  let activeLocationId = membership?.assignedLocationId ?? null;
  if (!activeLocationId) {
    try {
      const cookieStore = await cookies();
      activeLocationId =
        cookieStore.get("nextvisit_active_location")?.value ?? null;
    } catch {
      activeLocationId = null;
    }
  }

  const dbClient = isSupabaseAdminConfigured() ? createAdminClient() : supabase;
  const { data: merchant } = await dbClient
    .from("merchants")
    .select("shop_name")
    .eq("id", merchantOwnerId)
    .maybeSingle<Pick<Merchant, "shop_name">>();

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#111827]">
      <Navbar variant="light" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <StaffScannerClient
          initialQuery={q}
          shopName={merchant?.shop_name ?? null}
          role={role}
          activeLocationId={activeLocationId}
        />
      </main>
    </div>
  );
}
