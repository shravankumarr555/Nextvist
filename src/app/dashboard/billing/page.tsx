import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Sparkles } from "lucide-react";
import { getAuthenticatedMerchantContext } from "@/lib/merchant-data";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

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
  const pct = Math.min(100, Math.round((totalStampsUsed / 100) * 100));

  return (
    <DashboardShell
      shopName={ctx.merchant?.shop_name ?? "NextVisit"}
      brandColor={ctx.merchant?.brand_color ?? "#18181B"}
      logoUrl={ctx.merchant?.logo_url}
    >
      <div className="space-y-5">
        <Link
          href="/dashboard/shop"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-950"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Shop Hub
        </Link>

        <div className="rounded-3xl border border-zinc-200/80 bg-white p-6 shadow-2xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            <Sparkles className="h-3.5 w-3.5" />
            Starter Plan · Free
          </span>

          <h1 className="mt-3 text-2xl font-bold tracking-tight text-zinc-950">
            {totalStampsUsed} of 100 free stamps used
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Your first 100 stamps are completely free—no bank card needed.
          </p>

          <div className="mt-5 h-3 w-full overflow-hidden rounded-full bg-zinc-100">
            <div
              className="h-full rounded-full bg-zinc-950 transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>

          <ul className="mt-6 space-y-2.5 text-sm text-zinc-700">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Unlimited Apple &amp; Google Wallet members
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Printable A4, A5 &amp; Table tent posters + Instagram Story kit
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Staff QR scanner &amp; Counter tablet kiosk
            </li>
          </ul>
        </div>
      </div>
    </DashboardShell>
  );
}
