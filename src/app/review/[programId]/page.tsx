import type { Metadata } from "next";
import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { createSafeClient } from "@/lib/supabase/server";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import { getMerchantMetadataByUserId } from "@/lib/merchant-data";
import {
  getLocationsForMerchant,
  parseLocationMappingMetadata,
  resolvePassLocationId,
  resolveProgramLocationId,
} from "@/lib/multistore";
import { resolveReviewAndLocationInput } from "@/lib/reviews";
import { ReviewGateClient } from "@/components/ReviewGateClient";
import type { LoyaltyProgram, Merchant } from "@/types/loyalty";

export const metadata: Metadata = {
  title: "NextVisit — Rate Your Visit",
};

export const dynamic = "force-dynamic";

export default async function ReviewGatePage({
  params,
  searchParams,
}: {
  params: Promise<{ programId: string }>;
  searchParams: Promise<{ passId?: string; locationId?: string }>;
}) {
  const { programId } = await params;
  const query = await searchParams;

  if (!isSupabaseConfigured()) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F9FA] p-6 text-center">
        <div className="max-w-md rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-8 shadow-sm">
          <h1 className="text-xl font-bold text-[#111827]">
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
      <div className="flex min-h-screen items-center justify-center bg-[#F8F9FA] p-6 text-center">
        <div className="max-w-md rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-8 shadow-sm">
          <h1 className="text-xl font-bold text-[#111827]">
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
      <div className="flex min-h-screen items-center justify-center bg-[#F8F9FA] p-6 text-center">
        <div className="max-w-md rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-8 shadow-xs">
          <h1 className="text-xl font-bold text-[#111827]">Shop not found</h1>
          <p className="mt-2 text-sm text-[#4B5563]">
            This review link may be outdated.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex rounded-full bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#115E59]"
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
    location_id:
      (programRow as { location_id?: string | null }).location_id ?? null,
    stamps_required: programRow.stamps_required,
    reward_title: programRow.reward_title,
    created_at: programRow.created_at,
  };

  let rawUm: Record<string, unknown> = {};
  if (isSupabaseAdminConfigured()) {
    try {
      const { data: ownerRes } =
        await createAdminClient().auth.admin.getUserById(program.merchant_id);
      rawUm = (ownerRes?.user?.user_metadata ?? {}) as Record<string, unknown>;
    } catch {
      rawUm = {};
    }
  }

  const merchantMeta = await getMerchantMetadataByUserId(program.merchant_id);
  const { locationProgramMap, passLocationMap } =
    parseLocationMappingMetadata(rawUm);
  const locations = await getLocationsForMerchant(program.merchant_id, rawUm);
  const defaultLocationId =
    locations.find((l) => l.is_default)?.id ?? locations[0]?.id ?? null;

  const requestedPassId = query.passId?.trim() || null;
  let passLocationId: string | null = null;
  if (requestedPassId) {
    const { data: passRow } = await dbClient
      .from("customer_passes")
      .select("id, location_id")
      .eq("id", requestedPassId)
      .eq("program_id", program.id)
      .maybeSingle<{ id: string; location_id?: string | null }>();
    if (passRow) {
      passLocationId = passRow.location_id ?? null;
    }
  }

  const programLocationId = resolveProgramLocationId(
    program,
    locationProgramMap,
    defaultLocationId
  );
  const requestedLocId = query.locationId?.trim() || null;
  const resolvedLocationId =
    (requestedLocId && locations.some((l) => l.id === requestedLocId)
      ? requestedLocId
      : null) ??
    (requestedPassId
      ? resolvePassLocationId(
          { id: requestedPassId, location_id: passLocationId },
          programLocationId,
          passLocationMap
        )
      : programLocationId);

  const branchLocation = resolvedLocationId
    ? locations.find((l) => l.id === resolvedLocationId)
    : undefined;

  const rawReviewInput =
    branchLocation?.google_review_url?.trim() ||
    merchantMeta.reviewSettings.googleReviewUrl?.trim() ||
    "";

  const resolvedGoogleReviewUrl = rawReviewInput
    ? resolveReviewAndLocationInput(
        rawReviewInput,
        branchLocation?.address?.trim() ||
          merchantMeta.reviewSettings.shopLocationQuery?.trim() ||
          ""
      ).googleReviewUrl.trim()
    : "";

  return (
    <ReviewGateClient
      merchant={merchant}
      program={program}
      googleReviewUrl={resolvedGoogleReviewUrl}
      locationId={resolvedLocationId}
      passId={requestedPassId}
    />
  );
}
