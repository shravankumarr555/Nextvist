import type { Metadata } from "next";
import { getAuthenticatedMerchantContext } from "@/lib/merchant-data";
import { getRuntimeEnvVar } from "@/lib/supabase/env";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { EmptyProgramState } from "@/components/dashboard/EmptyProgramState";
import { LocationsClient } from "@/components/dashboard/LocationsClient";

export const metadata: Metadata = {
  title: "NextVisit — Locations & Store IDs",
};

export const dynamic = "force-dynamic";

export default async function LocationsPage() {
  const ctx = await getAuthenticatedMerchantContext("/dashboard/locations");
  const razorpayKeyId = getRuntimeEnvVar(
    "NEXT_PUBLIC_RAZORPAY_KEY_ID",
    process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID
  );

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
        <LocationsClient
          merchantId={ctx.merchantOwnerId}
          shopName={ctx.merchant.shop_name}
          userEmail={ctx.userEmail}
          ownerName={ctx.metadata.ownerName}
          role={ctx.role}
          multiStore={ctx.multiStore}
          initialLocations={ctx.locations}
          branchStats={ctx.branchStats}
          razorpayKeyId={razorpayKeyId}
        />
      )}
    </DashboardShell>
  );
}
