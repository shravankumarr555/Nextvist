import type { Metadata } from "next";
import { getAuthenticatedMerchantContext } from "@/lib/merchant-data";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { BillingClient } from "@/components/dashboard/BillingClient";

export const metadata: Metadata = {
  title: "NextVisit — Plan & Billing",
};

export const dynamic = "force-dynamic";

export default async function BillingPage() {
  const ctx = await getAuthenticatedMerchantContext("/dashboard/billing");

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
    >
      <BillingClient
        merchantId={ctx.userId}
        shopName={ctx.merchant?.shop_name ?? "Your Shop"}
        totalStampsUsed={totalStampsUsed}
        initialBilling={ctx.metadata.billing}
      />
    </DashboardShell>
  );
}
