import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthenticatedMerchantContext } from "@/lib/merchant-data";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { EmptyProgramState } from "@/components/dashboard/EmptyProgramState";
import { TodayClient } from "@/components/dashboard/TodayClient";

export const metadata: Metadata = {
  title: "NextVisit — Today",
};

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const ctx = await getAuthenticatedMerchantContext("/dashboard");

  if (ctx.role === "staff") {
    redirect("/scan");
  }

  if (!ctx.configured) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F9FA] p-6 text-center">
        <div className="max-w-md rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-8">
          <h1 className="text-xl font-bold text-[#111827]">Supabase not configured</h1>
          <p className="mt-2 text-sm text-[#4B5563]">
            Add your Supabase credentials to `.env.local` to enable the Merchant Dashboard.
          </p>
        </div>
      </div>
    );
  }

  return (
    <DashboardShell
      shopName={ctx.merchant?.shop_name ?? "NextVisit"}
      brandColor={ctx.merchant?.brand_color ?? "#18181B"}
      logoUrl={ctx.merchant?.logo_url}
      isMultiStoreEnabled={ctx.multiStore.isMultiStoreEnabled}
      locations={ctx.locations}
      activeLocationId={ctx.activeLocationId}
      role={ctx.role}
    >
      {!ctx.merchant || !ctx.program ? (
        <EmptyProgramState userEmail={ctx.userEmail} />
      ) : (
        <TodayClient
          key={`${ctx.activeLocationId ?? "all"}-${ctx.program.id}`}
          merchant={ctx.merchant}
          program={ctx.program}
          initialPasses={ctx.passes}
          initialPassRedemptions={ctx.metadata.passRedemptions}
          lanOrigin={ctx.lanOrigin}
          isMultiStoreEnabled={ctx.multiStore.isMultiStoreEnabled}
          activeLocationName={
            ctx.activeLocationId
              ? ctx.locations.find((l) => l.id === ctx.activeLocationId)?.name ??
                null
              : null
          }
          activeLocationId={ctx.activeLocationId}
          stampLogs={ctx.metadata.stampLogs}
          role={ctx.role}
        />
      )}
    </DashboardShell>
  );
}
