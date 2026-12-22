import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthenticatedMerchantContext } from "@/lib/merchant-data";
import { getRuntimeEnvVar } from "@/lib/supabase/env";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { EmptyProgramState } from "@/components/dashboard/EmptyProgramState";
import { ReviewsClient } from "@/components/dashboard/ReviewsClient";

export const metadata: Metadata = {
  title: "NextVisit — Reviews",
};

export const dynamic = "force-dynamic";

export default async function ReviewsPage() {
  const ctx = await getAuthenticatedMerchantContext("/dashboard/reviews");
  if (ctx.role === "staff") {
    redirect("/scan");
  }
  const googleMapsApiKey = getRuntimeEnvVar(
    "NEXT_PUBLIC_GOOGLE_MAPS_API_KEY",
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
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
        <ReviewsClient
          merchant={ctx.merchant}
          program={ctx.program}
          initialSettings={ctx.metadata.reviewSettings}
          initialPrivateReviews={ctx.metadata.privateReviews}
          lanOrigin={ctx.lanOrigin}
          googleMapsApiKey={googleMapsApiKey}
        />
      )}
    </DashboardShell>
  );
}
