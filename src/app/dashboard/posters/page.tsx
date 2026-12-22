import type { Metadata } from "next";
import { getAuthenticatedMerchantContext } from "@/lib/merchant-data";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { EmptyProgramState } from "@/components/dashboard/EmptyProgramState";
import { PostersClient } from "@/components/dashboard/PostersClient";

export const metadata: Metadata = {
  title: "NextVisit — Posters & Stories",
};

export const dynamic = "force-dynamic";

export default async function PostersPage() {
  const ctx = await getAuthenticatedMerchantContext("/dashboard/posters");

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
        <PostersClient
          merchant={ctx.merchant}
          program={ctx.program}
          categoryLabel={ctx.metadata.category}
          lanOrigin={ctx.lanOrigin}
        />
      )}
    </DashboardShell>
  );
}
