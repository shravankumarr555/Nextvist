import type { Metadata } from "next";
import { getAuthenticatedMerchantContext } from "@/lib/merchant-data";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { EmptyProgramState } from "@/components/dashboard/EmptyProgramState";
import { ShopHubClient } from "@/components/dashboard/ShopHubClient";

export const metadata: Metadata = {
  title: "NextVisit — Shop Hub",
};

export const dynamic = "force-dynamic";

export default async function ShopHubPage({
  searchParams,
}: {
  searchParams: Promise<{ resetPin?: string }>;
}) {
  const { resetPin } = await searchParams;
  const ctx = await getAuthenticatedMerchantContext("/dashboard/shop");

  const activeStamps = ctx.passes.reduce(
    (sum, p) => sum + (p.current_stamps || 0),
    0
  );
  const redeemedCount = Object.values(ctx.metadata.passRedemptions).reduce(
    (sum, c) => sum + (c || 0),
    0
  );
  const totalStampsUsed =
    activeStamps + redeemedCount * (ctx.program?.stamps_required ?? 8);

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
        <ShopHubClient
          merchant={ctx.merchant}
          program={ctx.program}
          userEmail={ctx.userEmail}
          initialMetadata={ctx.metadata}
          totalStampsUsed={totalStampsUsed}
          initialEditingDetails={resetPin === "1"}
          multiStore={ctx.multiStore}
          locationsCount={ctx.locations.length}
          membersCount={ctx.members.length}
          role={ctx.role}
        />
      )}
    </DashboardShell>
  );
}
