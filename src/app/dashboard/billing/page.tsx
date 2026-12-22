import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthenticatedMerchantContext } from "@/lib/merchant-data";
import { getRuntimeEnvVar } from "@/lib/supabase/env";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { BillingClient } from "@/components/dashboard/BillingClient";

export const metadata: Metadata = {
  title: "NextVisit — Plan & Billing",
};

export const dynamic = "force-dynamic";

export default async function BillingPage() {
  const ctx = await getAuthenticatedMerchantContext("/dashboard/billing");

  if (ctx.role !== "owner") {
    redirect(ctx.role === "staff" ? "/scan" : "/dashboard");
  }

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
      <BillingClient
        merchantId={ctx.userId}
        shopName={ctx.merchant?.shop_name ?? "Your Shop"}
        userEmail={ctx.userEmail}
        ownerName={ctx.metadata.ownerName}
        totalStampsUsed={totalStampsUsed}
        initialBilling={ctx.metadata.billing}
        razorpayKeyId={razorpayKeyId}
      />
    </DashboardShell>
  );
}
