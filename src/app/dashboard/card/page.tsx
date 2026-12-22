import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthenticatedMerchantContext } from "@/lib/merchant-data";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { EmptyProgramState } from "@/components/dashboard/EmptyProgramState";
import { CardBentoClient } from "@/components/dashboard/CardBentoClient";

export const metadata: Metadata = {
  title: "NextVisit — Your Card",
};

export const dynamic = "force-dynamic";

export default async function CardPage() {
  const ctx = await getAuthenticatedMerchantContext("/dashboard/card");

  if (ctx.role !== "owner") {
    redirect(ctx.role === "staff" ? "/scan" : "/dashboard");
  }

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
        <CardBentoClient
          key={`${ctx.activeLocationId ?? "all"}-${ctx.program.id}`}
          initialMerchant={ctx.merchant}
          initialProgram={ctx.program}
          programs={ctx.programs}
          programPassCounts={ctx.programPassCounts}
          memberCount={ctx.programPassCounts[ctx.program.id] ?? ctx.passes.length}
          categoryLabel={ctx.metadata.category}
          initialCelebrationMessage={ctx.metadata.celebrationMessage}
          lanOrigin={ctx.lanOrigin}
        />
      )}
    </DashboardShell>
  );
}
