import type { Metadata } from "next";
import { getAuthenticatedMerchantContext } from "@/lib/merchant-data";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { EmptyProgramState } from "@/components/dashboard/EmptyProgramState";
import { CustomersClient } from "@/components/dashboard/CustomersClient";

export const metadata: Metadata = {
  title: "NextVisit — Customers",
};

export const dynamic = "force-dynamic";

export default async function CustomersPage() {
  const ctx = await getAuthenticatedMerchantContext("/dashboard/customers");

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
        <CustomersClient
          key={`${ctx.activeLocationId ?? "all"}-${ctx.program.id}`}
          program={ctx.program}
          initialPasses={ctx.passes}
          initialPassRedemptions={ctx.metadata.passRedemptions}
          role={ctx.role}
          isMultiStoreEnabled={ctx.multiStore.isMultiStoreEnabled}
          activeLocationId={ctx.activeLocationId}
        />
      )}
    </DashboardShell>
  );
}
