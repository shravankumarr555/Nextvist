import type { Metadata } from "next";
import { getAuthenticatedMerchantContext } from "@/lib/merchant-data";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { EmptyProgramState } from "@/components/dashboard/EmptyProgramState";
import { KioskClient } from "@/components/dashboard/KioskClient";

export const metadata: Metadata = {
  title: "NextVisit — Counter Tablet",
};

export const dynamic = "force-dynamic";

export default async function KioskPage({
  searchParams,
}: {
  searchParams: Promise<{ launch?: string; programId?: string }>;
}) {
  const params = await searchParams;
  const ctx = await getAuthenticatedMerchantContext("/dashboard/kiosk");

  const preferredProgramId =
    params.programId || ctx.metadata.kioskProgramId || ctx.program?.id || "";
  const initialSelectedProgram =
    (preferredProgramId
      ? ctx.programs.find((p) => p.id === preferredProgramId)
      : undefined) ?? ctx.program;

  const autoLaunch =
    params.launch === "1" && ctx.metadata.kioskPinConfigured;

  return (
    <DashboardShell
      shopName={ctx.merchant?.shop_name ?? "NextVisit"}
      brandColor={ctx.merchant?.brand_color ?? "#18181B"}
      logoUrl={ctx.merchant?.logo_url}
    >
      {!ctx.merchant || !initialSelectedProgram ? (
        <EmptyProgramState userEmail={ctx.userEmail} />
      ) : (
        <KioskClient
          merchant={ctx.merchant}
          program={initialSelectedProgram}
          programs={ctx.programs}
          initialPin={ctx.metadata.kioskPin}
          initialPinConfigured={ctx.metadata.kioskPinConfigured}
          initialCooldownValue={ctx.metadata.cooldownValue}
          initialCooldownUnit={ctx.metadata.cooldownUnit}
          initialAutoLaunch={autoLaunch}
          userEmail={ctx.userEmail}
          lanOrigin={ctx.lanOrigin}
          googleReviewUrl={ctx.metadata.reviewSettings.googleReviewUrl}
          shopLocationQuery={ctx.metadata.reviewSettings.shopLocationQuery ?? ""}
          askAfterEnabled={ctx.metadata.reviewSettings.askAfterEnabled}
          askAfterVisit={ctx.metadata.reviewSettings.askAfterVisit}
        />
      )}
    </DashboardShell>
  );
}
