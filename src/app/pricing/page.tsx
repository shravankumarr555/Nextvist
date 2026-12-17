import type { Metadata } from "next";
import { PublicPageShell } from "@/components/PublicPageShell";
import { PricingClient } from "@/components/PricingClient";

export const metadata: Metadata = {
  title: "Pricing — NextVisit",
  description:
    "Simple, transparent INR pricing for NextVisit digital loyalty cards. Start free with 100 stamps, or upgrade to Growth monthly or yearly plans.",
};

export const dynamic = "force-dynamic";

export default function PricingPage() {
  return (
    <PublicPageShell
      eyebrow="Pricing"
      title="Simple, transparent pricing"
      subtitle="Start free with your first 100 stamps. Upgrade only when your loyalty program grows—billed cleanly in INR with UPI and cards accepted."
    >
      <PricingClient />
    </PublicPageShell>
  );
}
