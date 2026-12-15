import type { Metadata } from "next";
import Link from "next/link";
import { Bell, Cake, MapPin, Sparkles } from "lucide-react";
import { getAuthenticatedMerchantContext } from "@/lib/merchant-data";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

export const metadata: Metadata = {
  title: "NextVisit — Lock Screen Messages",
};

export const dynamic = "force-dynamic";

export default async function MessagesPage() {
  const ctx = await getAuthenticatedMerchantContext("/dashboard/messages");
  const shopName = ctx.merchant?.shop_name ?? "Your Shop";

  return (
    <DashboardShell
      shopName={shopName}
      brandColor={ctx.merchant?.brand_color ?? "#18181B"}
      logoUrl={ctx.merchant?.logo_url}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-200/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-700">
              Lock Screen Autopilot · Preview
            </span>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-zinc-950">
              Messages
            </h1>
            <p className="mt-1 text-sm text-zinc-600">
              Send lock-screen offers straight to Apple Wallet &amp; Google
              Wallet—no app, email list, or SMS fees.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-3xl border border-zinc-200/80 bg-white p-6 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-zinc-950 text-white">
                <Bell className="h-5 w-5" />
              </span>
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                Coming Soon
              </span>
            </div>
            <h2 className="mt-4 text-base font-bold text-zinc-950">
              Broadcast push offer
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500">
              Blast a slow-day special to all {ctx.passes.length} enrolled wallet
              holders in one tap.
            </p>
          </div>

          <div className="rounded-3xl border border-zinc-200/80 bg-white p-6 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-900">
                <Cake className="h-5 w-5" />
              </span>
              <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-[11px] font-semibold text-zinc-600">
                Autopilot
              </span>
            </div>
            <h2 className="mt-4 text-base font-bold text-zinc-950">
              Birthday &amp; win-back
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500">
              Automatically nudge customers who haven&apos;t visited in 30 days
              with a bonus stamp.
            </p>
          </div>
        </div>

        <div className="rounded-3xl border border-zinc-200/80 bg-white p-6 shadow-2xs">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-800">
                <MapPin className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-bold text-zinc-950">
                  Nearby walk-by reminder
                </h2>
                <p className="mt-1 text-xs text-zinc-500">
                  {ctx.metadata.address
                    ? `Active near ${ctx.metadata.address}`
                    : "Add your shop address in Shop Hub to enable lock-screen nearby alerts."}
                </p>
              </div>
            </div>
            <Link
              href="/dashboard/shop"
              className="shrink-0 rounded-full border border-zinc-200 px-3.5 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100"
            >
              Edit address
            </Link>
          </div>
        </div>

        <div className="rounded-3xl border border-dashed border-zinc-300 bg-white/60 p-5 text-center text-xs text-zinc-500">
          <Sparkles className="mx-auto mb-1.5 h-4 w-4 text-zinc-400" />
          Live stamp-update lock-screen banners are already active whenever you
          tap <strong>+1 Stamp</strong> or <strong>Redeem</strong> in{" "}
          <Link href="/scan" className="font-semibold text-zinc-900 underline">
            Staff Scanner
          </Link>
          .
        </div>
      </div>
    </DashboardShell>
  );
}
