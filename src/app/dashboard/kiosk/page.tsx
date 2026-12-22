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

  const activeBranch = ctx.activeLocationId
    ? ctx.locations.find((l) => l.id === ctx.activeLocationId)
    : undefined;
  const branchPin =
    activeBranch?.kiosk_pin && /^\d{4}$/.test(activeBranch.kiosk_pin)
      ? activeBranch.kiosk_pin
      : ctx.metadata.kioskPin;
  const branchPinConfigured =
    /^\d{4}$/.test(branchPin) || ctx.metadata.kioskPinConfigured;
  const branchReviewUrl =
    activeBranch?.google_review_url?.trim() ||
    ctx.metadata.reviewSettings.googleReviewUrl;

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
      {!ctx.merchant || !initialSelectedProgram ? (
        <EmptyProgramState userEmail={ctx.userEmail} />
      ) : (
        <KioskClient
          merchant={ctx.merchant}
          program={initialSelectedProgram}
          programs={ctx.programs}
          initialPin={branchPin}
          initialPinConfigured={branchPinConfigured}
          initialCooldownValue={ctx.metadata.cooldownValue}
          initialCooldownUnit={ctx.metadata.cooldownUnit}
          initialAutoLaunch={autoLaunch}
          userEmail={ctx.userEmail}
          lanOrigin={ctx.lanOrigin}
          googleReviewUrl={branchReviewUrl}
          shopLocationQuery={
            activeBranch?.address ||
            ctx.metadata.reviewSettings.shopLocationQuery ||
            ""
          }
          askAfterEnabled={ctx.metadata.reviewSettings.askAfterEnabled}
          askAfterVisit={ctx.metadata.reviewSettings.askAfterVisit}
          locationId={activeBranch?.id ?? null}
          storeCode={activeBranch?.store_code ?? null}
          locationName={activeBranch?.name ?? null}
        />
      )}
    </DashboardShell>
  );
}
