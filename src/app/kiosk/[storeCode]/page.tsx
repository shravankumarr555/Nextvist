import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createSafeClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import {
  createBranchProgramForLocation,
  getLocationByStoreCode,
  parseLocationMappingMetadata,
  resolveProgramLocationId,
  resolveUserMerchantMembership,
} from "@/lib/multistore";
import { getMerchantMetadataByUserId } from "@/lib/merchant-data";
import { getLanOrigin } from "@/lib/network";
import { KioskClient } from "@/components/dashboard/KioskClient";
import type { LoyaltyProgram, Merchant } from "@/types/loyalty";

export const metadata: Metadata = {
  title: "NextVisit — Branch Counter Tablet",
};

export const dynamic = "force-dynamic";

export default async function BranchKioskPage({
  params,
}: {
  params: Promise<{ storeCode: string }>;
}) {
  const { storeCode } = await params;

  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await createSafeClient();
  if (!supabase) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/kiosk/${storeCode}`)}`);
  }

  const resolved = await getLocationByStoreCode(storeCode);
  if (!resolved) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F9FA] p-6 text-center">
        <div className="max-w-md rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-8 shadow-sm">
          <h1 className="text-xl font-bold text-[#111827]">
            Store ID not found
          </h1>
          <p className="mt-2 text-sm text-[#4B5563]">
            No branch matched Store ID <strong>{storeCode}</strong>.
          </p>
          <Link
            href="/dashboard"
            className="mt-5 inline-flex rounded-full bg-[#0F766E] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#115E59]"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const membership = await resolveUserMerchantMembership(
    user.id,
    user.email ?? ""
  );
  const userMerchantId = membership?.merchantId ?? user.id;

  if (
    userMerchantId !== resolved.merchantId ||
    (membership?.assignedLocationId &&
      membership.assignedLocationId !== resolved.location.id)
  ) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F9FA] p-6 text-center">
        <div className="max-w-md rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-8 shadow-sm">
          <h1 className="text-xl font-bold text-[#111827]">
            Unauthorized Branch Kiosk
          </h1>
          <p className="mt-2 text-sm text-[#4B5563]">
            Your account does not have permission to open Counter Tablet for{" "}
            <strong>{resolved.location.name}</strong>.
          </p>
          <Link
            href="/dashboard"
            className="mt-5 inline-flex rounded-full bg-[#0F766E] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#115E59]"
          >
            Go to My Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const dbClient = isSupabaseAdminConfigured() ? createAdminClient() : supabase;

  const [{ data: merchant }, { data: programRows }] = await Promise.all([
    dbClient
      .from("merchants")
      .select("*")
      .eq("id", resolved.merchantId)
      .maybeSingle<Merchant>(),
    dbClient
      .from("loyalty_programs")
      .select("*")
      .eq("merchant_id", resolved.merchantId)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  let rawOwnerUm: Record<string, unknown> = {};
  if (isSupabaseAdminConfigured()) {
    try {
      const { data: ownerRes } = await createAdminClient().auth.admin.getUserById(
        resolved.merchantId
      );
      rawOwnerUm =
        (ownerRes?.user?.user_metadata as Record<string, unknown> | undefined) ??
        {};
    } catch {
      rawOwnerUm = {};
    }
  }
  const { locationProgramMap } = parseLocationMappingMetadata(rawOwnerUm);
  const allPrograms: LoyaltyProgram[] = (
    (programRows as LoyaltyProgram[]) ?? []
  ).map((p) => ({
    ...p,
    location_id: resolveProgramLocationId(
      p,
      locationProgramMap,
      resolved.location.is_default ? resolved.location.id : null
    ),
  }));

  let programs: LoyaltyProgram[] = allPrograms.filter(
    (p) => p.location_id === resolved.location.id
  );
  if (programs.length === 0 && merchant) {
    const branchProg = await createBranchProgramForLocation(
      resolved.merchantId,
      resolved.location.id
    );
    if (branchProg) {
      programs = [branchProg];
    }
  }

  const metadata = await getMerchantMetadataByUserId(resolved.merchantId);

  const selectedProgram =
    (metadata.kioskProgramId
      ? programs.find((p) => p.id === metadata.kioskProgramId)
      : undefined) ?? programs[0];

  if (!merchant || !selectedProgram) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F9FA] p-6 text-center">
        <div className="max-w-md rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-8 shadow-sm">
          <h1 className="text-xl font-bold text-[#111827]">
            Create a loyalty card first
          </h1>
          <Link
            href="/start"
            className="mt-5 inline-flex rounded-full bg-[#0F766E] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#115E59]"
          >
            Open Card Builder
          </Link>
        </div>
      </div>
    );
  }

  const branchPin =
    resolved.location.kiosk_pin && /^\d{4}$/.test(resolved.location.kiosk_pin)
      ? resolved.location.kiosk_pin
      : metadata.kioskPin;
  const branchPinConfigured =
    /^\d{4}$/.test(branchPin) || metadata.kioskPinConfigured;

  const branchReviewUrl =
    resolved.location.google_review_url?.trim() ||
    metadata.reviewSettings.googleReviewUrl;

  return (
    <div className="min-h-screen bg-[#F8F9FA] p-4 text-[#111827] sm:p-6">
      <div className="mx-auto max-w-4xl">
        <KioskClient
          merchant={merchant}
          program={selectedProgram}
          programs={programs}
          initialPin={branchPin}
          initialPinConfigured={branchPinConfigured}
          initialCooldownValue={metadata.cooldownValue}
          initialCooldownUnit={metadata.cooldownUnit}
          initialAutoLaunch={branchPinConfigured}
          userEmail={user.email ?? ""}
          lanOrigin={getLanOrigin(3000)}
          googleReviewUrl={branchReviewUrl}
          shopLocationQuery={
            resolved.location.address ||
            metadata.reviewSettings.shopLocationQuery ||
            ""
          }
          askAfterEnabled={metadata.reviewSettings.askAfterEnabled}
          askAfterVisit={metadata.reviewSettings.askAfterVisit}
          locationId={resolved.location.id}
          storeCode={resolved.location.store_code}
          locationName={resolved.location.name}
        />
      </div>
    </div>
  );
}
