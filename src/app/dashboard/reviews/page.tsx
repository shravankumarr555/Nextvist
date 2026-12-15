import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, MessageSquareHeart, Star } from "lucide-react";
import { getAuthenticatedMerchantContext } from "@/lib/merchant-data";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

export const metadata: Metadata = {
  title: "NextVisit — Reviews",
};

export const dynamic = "force-dynamic";

export default async function ReviewsPage() {
  const ctx = await getAuthenticatedMerchantContext("/dashboard/reviews");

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

        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950">
            Reviews
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            What customers say about their visit.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-3xl border border-zinc-200/80 bg-white p-6 shadow-2xs">
            <div className="flex items-center gap-1 text-amber-400">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} className="h-4 w-4 fill-amber-400" />
              ))}
            </div>
            <h2 className="mt-4 text-base font-bold text-zinc-950">
              Google Review prompts
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500">
              After their 3rd visit, happy customers receive a lock-screen
              prompt linking directly to your Google Business profile.
            </p>
          </div>

          <div className="rounded-3xl border border-zinc-200/80 bg-white p-6 shadow-2xs">
            <MessageSquareHeart className="h-6 w-6 text-zinc-800" />
            <h2 className="mt-4 text-base font-bold text-zinc-950">
              Private visit feedback
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500">
              Lower ratings open a private note straight to your Shop Hub so
              you can fix an issue before it goes public.
            </p>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
