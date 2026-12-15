import { redirect } from "next/navigation";
import { createSafeClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import { getLanOrigin } from "@/lib/network";
import type { CustomerPass, LoyaltyProgram, Merchant } from "@/types/loyalty";

export interface MerchantMetadata {
  ownerName: string;
  category: string;
  address: string;
  hours: string;
  celebrationMessage: string;
  referralEnabled: boolean;
  referralBonusStamps: number;
  passRedemptions: Record<string, number>;
}

export interface MerchantContext {
  configured: boolean;
  userId: string;
  userEmail: string;
  merchant: Merchant | null;
  program: LoyaltyProgram | null;
  passes: CustomerPass[];
  metadata: MerchantMetadata;
  lanOrigin: string | null;
}

export async function getAuthenticatedMerchantContext(
  redirectNext = "/dashboard"
): Promise<MerchantContext> {
  if (!isSupabaseConfigured()) {
    return {
      configured: false,
      userId: "",
      userEmail: "",
      merchant: null,
      program: null,
      passes: [],
      metadata: {
        ownerName: "",
        category: "Coffee shop",
        address: "",
        hours: "",
        celebrationMessage: "You did it! Your reward is ready.",
        referralEnabled: true,
        referralBonusStamps: 1,
        passRedemptions: {},
      },
      lanOrigin: getLanOrigin(3000),
    };
  }

  const supabase = await createSafeClient();
  if (!supabase) {
    return {
      configured: false,
      userId: "",
      userEmail: "",
      merchant: null,
      program: null,
      passes: [],
      metadata: {
        ownerName: "",
        category: "Coffee shop",
        address: "",
        hours: "",
        celebrationMessage: "You did it! Your reward is ready.",
        referralEnabled: true,
        referralBonusStamps: 1,
        passRedemptions: {},
      },
      lanOrigin: getLanOrigin(3000),
    };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(redirectNext)}`);
  }

  const dbClient = isSupabaseAdminConfigured() ? createAdminClient() : supabase;

  const { data: merchant } = await dbClient
    .from("merchants")
    .select("*")
    .eq("id", user.id)
    .maybeSingle<Merchant>();

  const { data: program } = await dbClient
    .from("loyalty_programs")
    .select("*")
    .eq("merchant_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<LoyaltyProgram>();

  let passes: CustomerPass[] = [];
  if (program) {
    const { data: passRows } = await dbClient
      .from("customer_passes")
      .select("*")
      .eq("program_id", program.id)
      .order("created_at", { ascending: false })
      .limit(200);
    passes = (passRows as CustomerPass[]) ?? [];
  }

  const um = (user.user_metadata ?? {}) as Record<string, unknown>;

  const metadata: MerchantMetadata = {
    ownerName: typeof um.owner_name === "string" ? um.owner_name : "",
    category: typeof um.category === "string" ? um.category : "Coffee shop",
    address: typeof um.address === "string" ? um.address : "",
    hours: typeof um.hours === "string" ? um.hours : "",
    celebrationMessage:
      typeof um.celebration_message === "string" && um.celebration_message.trim()
        ? um.celebration_message
        : "You did it! Your reward is ready.",
    referralEnabled:
      typeof um.referral_enabled === "boolean" ? um.referral_enabled : true,
    referralBonusStamps:
      typeof um.referral_bonus_stamps === "number"
        ? um.referral_bonus_stamps
        : 1,
    passRedemptions:
      (um.pass_redemptions as Record<string, number> | undefined) ?? {},
  };

  return {
    configured: true,
    userId: user.id,
    userEmail: user.email ?? "",
    merchant: merchant ?? null,
    program: program ?? null,
    passes,
    metadata,
    lanOrigin: getLanOrigin(3000),
  };
}
