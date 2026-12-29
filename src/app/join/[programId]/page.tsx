import type { Metadata } from "next";
import Link from "next/link";
import { JoinPassClient } from "@/components/JoinPassClient";
import { createAdminClient } from "@/lib/supabase/admin";
import { createSafeClient } from "@/lib/supabase/server";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/supabase/env";
import { getMerchantMetadataByUserId } from "@/lib/merchant-data";
import { getLocationsForMerchant } from "@/lib/multistore";
import { getWalletPass, isMockWalletMode } from "@/lib/wallet-api";
import { getVapidConfig } from "@/lib/web-push";
import type {
  CustomerPass,
  LoyaltyProgram,
  Merchant,
  WalletPassResult,
} from "@/types/loyalty";

export const metadata: Metadata = {
  title: "NextVisit — Your Digital Loyalty Card",
};

export const dynamic = "force-dynamic";

export default async function JoinProgramPage({
  params,
  searchParams,
}: {
  params: Promise<{ programId: string }>;
  searchParams: Promise<{ passId?: string; ref?: string }>;
}) {
  const { programId } = await params;
  const { passId, ref } = await searchParams;

  if (!isSupabaseConfigured()) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#2C2830] p-6 text-center">
        <div className="max-w-md rounded-3xl border border-[#6B587C]/50 bg-[#362F3D] p-8 shadow-xl">
          <h1 className="text-xl font-bold text-[#F8F7FA]">
            Supabase not configured
          </h1>
          <p className="mt-2 text-sm text-[#C5BCD0]">
            Configure `.env.local` to load this loyalty program.
          </p>
        </div>
      </div>
    );
  }

  const dbClient = isSupabaseAdminConfigured()
    ? createAdminClient()
    : await createSafeClient();

  if (!dbClient) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#2C2830] p-6 text-center">
        <div className="max-w-md rounded-3xl border border-[#6B587C]/50 bg-[#362F3D] p-8 shadow-xl">
          <h1 className="text-xl font-bold text-[#F8F7FA]">
            Supabase not configured
          </h1>
          <p className="mt-2 text-sm text-[#C5BCD0]">
            Configure `.env.local` to load this loyalty program.
          </p>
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
      <div className="flex min-h-screen items-center justify-center bg-[#2C2830] p-6 text-center">
        <div className="max-w-md rounded-3xl border border-[#6B587C]/50 bg-[#362F3D] p-8 shadow-xl">
          <h1 className="text-xl font-bold text-[#F8F7FA]">
            Loyalty program not found
          </h1>
          <p className="mt-2 text-sm text-[#C5BCD0]">
            This QR code may be outdated or the shop has not launched yet.
          </p>
          <Link
            href="/"
            className="btn-3d-gold mt-5 inline-flex rounded-full px-5 py-2.5 text-sm font-extrabold"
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

  let initialPass: CustomerPass | null = null;
  let initialWallet: WalletPassResult | null = null;
  if (passId) {
    const { data: existingPass } = await dbClient
      .from("customer_passes")
      .select("*")
      .eq("id", passId)
      .eq("program_id", program.id)
      .maybeSingle<CustomerPass>();
    initialPass = existingPass ?? null;
    if (initialPass) {
      initialWallet = await getWalletPass(
        initialPass.wallet_pass_id,
        initialPass.id
      );
    }
  }

  const merchantMeta = await getMerchantMetadataByUserId(program.merchant_id);
  const locations = await getLocationsForMerchant(program.merchant_id);
  const resolvedLocationId =
    initialPass?.location_id ??
    programRow.location_id ??
    (locations.length === 1
      ? locations[0].id
      : locations.find((l) => l.is_default)?.id ?? locations[0]?.id ?? null);

  let validRefPassId: string | null = null;
  let referrerName: string | null = null;
  if (ref && merchantMeta.referralEnabled) {
    const { data: refPass } = await dbClient
      .from("customer_passes")
      .select("id, customer_name")
      .eq("id", ref)
      .eq("program_id", program.id)
      .maybeSingle<{ id: string; customer_name: string }>();

    if (refPass) {
      validRefPassId = refPass.id;
      referrerName = refPass.customer_name.split(/\s+/)[0] || refPass.customer_name;
    }
  }

  return (
    <JoinPassClient
      merchant={merchant}
      program={program}
      initialPass={initialPass}
      initialWallet={initialWallet}
      mockWalletMode={isMockWalletMode()}
      refPassId={validRefPassId}
      referrerName={referrerName}
      referralEnabled={merchantMeta.referralEnabled}
      referralBonusStamps={merchantMeta.referralBonusStamps}
      googleReviewUrl={merchantMeta.reviewSettings.googleReviewUrl}
      shopLocationQuery={merchantMeta.reviewSettings.shopLocationQuery ?? ""}
      askAfterEnabled={merchantMeta.reviewSettings.askAfterEnabled}
      askAfterVisit={merchantMeta.reviewSettings.askAfterVisit}
      locationId={resolvedLocationId}
      vapidPublicKey={getVapidConfig().publicKey}
    />
  );
}
