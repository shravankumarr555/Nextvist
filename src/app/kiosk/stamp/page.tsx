import type { Metadata } from "next";
import Link from "next/link";
import { QrCode } from "lucide-react";
import { verifyKioskStampToken } from "@/lib/kiosk-token";
import { createAdminClient } from "@/lib/supabase/admin";
import { createSafeClient } from "@/lib/supabase/server";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import { getMerchantMetadataByUserId } from "@/lib/merchant-data";
import { resolveReviewAndLocationInput } from "@/lib/reviews";
import { getVapidConfig } from "@/lib/web-push";
import { KioskCustomerStampClient } from "@/components/KioskCustomerStampClient";
import type { LoyaltyProgram, Merchant } from "@/types/loyalty";

export const metadata: Metadata = {
  title: "NextVisit — Collect Counter Stamp",
};

export const dynamic = "force-dynamic";

export default async function KioskStampPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token = "" } = await searchParams;

  if (!isSupabaseConfigured()) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#2C2830] p-6 text-center">
        <div className="max-w-md rounded-3xl border border-[#6B587C]/50 bg-[#362F3D] p-8 shadow-xl">
          <h1 className="text-xl font-bold text-[#F8F7FA]">
            Service unavailable
          </h1>
          <p className="mt-2 text-sm text-[#C5BCD0]">
            Supabase environment variables are not configured.
          </p>
        </div>
      </div>
    );
  }

  const verification = await verifyKioskStampToken(token);
  if (!verification.valid) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#2C2830] p-6 text-center text-[#F8F7FA]">
        <div className="w-full max-w-md rounded-3xl border border-[#6B587C]/50 bg-[#362F3D] p-8 shadow-xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#6B587C] text-[#F3BF4C]">
            <QrCode className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-extrabold tracking-tight text-[#F8F7FA]">
            Counter QR Code Expired
          </h1>
          <p className="mt-2 text-sm text-[#C5BCD0]">{verification.error}</p>
          <p className="mt-4 rounded-2xl border border-[#6B587C]/45 bg-[#2C2830] px-4 py-3 text-xs text-[#C5BCD0]">
            For security, counter QR codes refresh automatically every 45
            seconds. Please point your camera at the tablet screen again.
          </p>
          <Link
            href="/"
            className="btn-3d-gold mt-6 inline-flex rounded-full px-5 py-2.5 text-xs font-extrabold"
          >
            Back to NextVisit
          </Link>
        </div>
      </div>
    );
  }

  const dbClient = isSupabaseAdminConfigured()
    ? createAdminClient()
    : await createSafeClient();

  if (!dbClient) {
    return null;
  }

  const { data: programRow } = await dbClient
    .from("loyalty_programs")
    .select("*, merchants(*)")
    .eq("id", verification.payload.pid)
    .eq("merchant_id", verification.payload.mid)
    .maybeSingle();

  if (!programRow || !programRow.merchants) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#2C2830] p-6 text-center">
        <div className="w-full max-w-md rounded-3xl border border-[#6B587C]/50 bg-[#362F3D] p-8 shadow-xl">
          <h1 className="text-xl font-bold text-[#F8F7FA]">
            Loyalty card not found
          </h1>
          <p className="mt-2 text-sm text-[#C5BCD0]">
            This counter tablet card could not be found.
          </p>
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

  const meta = await getMerchantMetadataByUserId(program.merchant_id);
  const googleReviewUrl = resolveReviewAndLocationInput(
    meta.reviewSettings.googleReviewUrl ||
      meta.reviewSettings.shopLocationQuery ||
      "",
    meta.reviewSettings.shopLocationQuery || ""
  ).googleReviewUrl;

  return (
    <KioskCustomerStampClient
      token={token}
      merchant={merchant}
      program={program}
      googleReviewUrl={googleReviewUrl}
      vapidPublicKey={getVapidConfig().publicKey}
    />
  );
}
