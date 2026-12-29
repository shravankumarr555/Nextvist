import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthenticatedMerchantContext } from "@/lib/merchant-data";
import {
  isGoogleWalletDirectConfigured,
  isMockWalletMode,
} from "@/lib/wallet-api";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { EmptyProgramState } from "@/components/dashboard/EmptyProgramState";
import { MessagesClient } from "@/components/dashboard/MessagesClient";

export const metadata: Metadata = {
  title: "NextVisit — Lock Screen Messages",
};

export const dynamic = "force-dynamic";

export default async function MessagesPage() {
  const ctx = await getAuthenticatedMerchantContext("/dashboard/messages");
  if (ctx.role !== "owner") {
    redirect(ctx.role === "staff" ? "/scan" : "/dashboard");
  }
  const shopName = ctx.merchant?.shop_name ?? "Your Shop";

  return (
    <DashboardShell
      shopName={shopName}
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
        <MessagesClient
          merchant={ctx.merchant}
          program={ctx.program}
          passes={ctx.passes}
          locations={ctx.locations}
          activeLocationId={ctx.activeLocationId}
          initialSettings={ctx.metadata.messaging}
          initialCampaigns={ctx.metadata.campaigns}
          mockWalletMode={isMockWalletMode()}
          googleWalletDirectConfigured={isGoogleWalletDirectConfigured()}
        />
      )}
    </DashboardShell>
  );
}
