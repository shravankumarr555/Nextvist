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

export default async function CustomerCardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  if (!isSupabaseConfigured()) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#2C2830] p-6 text-center">
        <div className="max-w-md rounded-3xl border border-[#6B587C]/50 bg-[#362F3D] p-8 shadow-xl">
          <h1 className="text-xl font-bold text-[#F8F7FA]">
            Supabase not configured
          </h1>
          <p className="mt-2 text-sm text-[#C5BCD0]">
            Configure `.env.local` to load this loyalty card.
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
            Configure `.env.local` to load this loyalty card.
          </p>
        </div>
      </div>
    );
  }

  let initialPass: CustomerPass | null = null;
  let initialWallet: WalletPassResult | null = null;
  let programRow: {
    id: string;
    merchant_id: string;
    stamps_required: number;
    reward_title: string;
    created_at: string;
    merchants: Merchant | Merchant[] | null;
  } | null = null;

  // 1. Try resolving id as a customer_passes.id first
  const { data: passRow } = await dbClient
    .from("customer_passes")
    .select("*")
    .eq("id", id)
    .maybeSingle<CustomerPass>();

  if (passRow) {
    initialPass = passRow;
    const { data: linkedProgram } = await dbClient
      .from("loyalty_programs")
      .select("*, merchants(*)")
      .eq("id", passRow.program_id)
      .maybeSingle();
    programRow = linkedProgram ?? null;
    initialWallet = await getWalletPass(passRow.wallet_pass_id, passRow.id);
  } else {
    // 2. Fallback: allow id to be a loyalty_programs.id
    const { data: directProgram } = await dbClient
      .from("loyalty_programs")
      .select("*, merchants(*)")
      .eq("id", id)
      .maybeSingle();
    programRow = directProgram ?? null;
  }

  if (!programRow || !programRow.merchants) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#2C2830] p-6 text-center">
        <div className="max-w-md rounded-3xl border border-[#6B587C]/50 bg-[#362F3D] p-8 shadow-xl">
          <h1 className="text-xl font-bold text-[#F8F7FA]">
            Loyalty card not found
          </h1>
          <p className="mt-2 text-sm text-[#C5BCD0]">
            This card link may be expired or removed.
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

  const merchantMeta = await getMerchantMetadataByUserId(program.merchant_id);
  const locations = await getLocationsForMerchant(program.merchant_id);
  const resolvedLocationId =
    initialPass?.location_id ??
    (programRow as { location_id?: string | null }).location_id ??
    (locations.length === 1
      ? locations[0].id
      : locations.find((l) => l.is_default)?.id ?? locations[0]?.id ?? null);

  return (
    <JoinPassClient
      merchant={merchant}
      program={program}
      initialPass={initialPass}
      initialWallet={initialWallet}
      mockWalletMode={isMockWalletMode()}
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
