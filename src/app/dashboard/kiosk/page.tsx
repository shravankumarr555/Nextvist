import type { Metadata } from "next";
import { getAuthenticatedMerchantContext } from "@/lib/merchant-data";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { EmptyProgramState } from "@/components/dashboard/EmptyProgramState";
import { KioskClient } from "@/components/dashboard/KioskClient";

export const metadata: Metadata = {
  title: "NextVisit — Counter Tablet",
};

export const dynamic = "force-dynamic";

export default async function KioskPage() {
  const ctx = await getAuthenticatedMerchantContext("/dashboard/kiosk");

  return (
    <DashboardShell
      shopName={ctx.merchant?.shop_name ?? "NextVisit"}
      brandColor={ctx.merchant?.brand_color ?? "#18181B"}
      logoUrl={ctx.merchant?.logo_url}
    >
      {!ctx.merchant || !ctx.program ? (
        <EmptyProgramState userEmail={ctx.userEmail} />
      ) : (
        <KioskClient
          merchant={ctx.merchant}
          program={ctx.program}
          kioskPin={ctx.metadata.kioskPin}
          lanOrigin={ctx.lanOrigin}
          googleReviewUrl={ctx.metadata.reviewSettings.googleReviewUrl}
          askAfterEnabled={ctx.metadata.reviewSettings.askAfterEnabled}
          askAfterVisit={ctx.metadata.reviewSettings.askAfterVisit}
        />
      )}
    </DashboardShell>
  );
}
