import type { Metadata } from "next";
import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { createSafeClient } from "@/lib/supabase/server";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import { getMerchantMetadataByUserId } from "@/lib/merchant-data";
import { ReviewGateClient } from "@/components/ReviewGateClient";
import type { LoyaltyProgram, Merchant } from "@/types/loyalty";

export const metadata: Metadata = {
  title: "NextVisit — Rate Your Visit",
};

export const dynamic = "force-dynamic";

export default async function ReviewGatePage({
  params,
}: {
  params: Promise<{ programId: string }>;
}) {
  const { programId } = await params;

  if (!isSupabaseConfigured()) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F6F2] p-6 text-center">
        <div className="max-w-md rounded-3xl border border-zinc-200 bg-white p-8">
          <h1 className="text-xl font-bold text-zinc-950">
            Supabase not configured
          </h1>
        </div>
      </div>
    );
  }

  const dbClient = isSupabaseAdminConfigured()
    ? createAdminClient()
    : await createSafeClient();

  if (!dbClient) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F6F2] p-6 text-center">
        <div className="max-w-md rounded-3xl border border-zinc-200 bg-white p-8">
          <h1 className="text-xl font-bold text-zinc-950">
            Review page unavailable
          </h1>
        </div>
      </div>
    );
  }

  const { data: programRow } = await dbClient
    .from("loyalty_programs")
    .select("*, merchants(*)")
    .eq("id", programId)
    .maybeSingle();

  if (!programRow || !programRow.merchants) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F6F2] p-6 text-center">
        <div className="max-w-md rounded-3xl border border-zinc-200 bg-white p-8 shadow-xs">
          <h1 className="text-xl font-bold text-zinc-950">Shop not found</h1>
          <p className="mt-2 text-sm text-zinc-600">
            This review link may be outdated.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex rounded-full bg-zinc-950 px-5 py-2.5 text-sm font-semibold text-white"
          >
            Go home
          </Link>
        </div>
      </div>
    );
  }

  const merchant = (
    Array.isArray(programRow.merchants)
      ? programRow.merchants[0]
      : programRow.merchants
  ) as Merchant;

  const program: LoyaltyProgram = {
    id: programRow.id,
    merchant_id: programRow.merchant_id,
    stamps_required: programRow.stamps_required,
    reward_title: programRow.reward_title,
    created_at: programRow.created_at,
  };

  const merchantMeta = await getMerchantMetadataByUserId(program.merchant_id);

  return (
    <ReviewGateClient
      merchant={merchant}
      program={program}
      googleReviewUrl={merchantMeta.reviewSettings.googleReviewUrl}
    />
  );
}
