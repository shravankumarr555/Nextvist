import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createSafeClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import { getLanOrigin } from "@/lib/network";
import {
  normalizeCooldownUnit,
  normalizeCooldownValue,
  type CooldownUnit,
} from "@/lib/cooldown";
import type { CustomerPass, LoyaltyProgram, Merchant } from "@/types/loyalty";

export type AudienceSegment = "everyone" | "reward_waiting" | "slipping_away";

export interface MessageCampaign {
  id: string;
  message: string;
  segment: AudienceSegment;
  recipientCount: number;
  bonusStampAdded: boolean;
  status: "sent" | "scheduled" | "draft";
  scheduledFor?: string;
  createdAt: string;
}

export interface MessagingSettings {
  slippingAwayEnabled: boolean;
  slippingAwayMessage: string;
  birthdayEnabled: boolean;
  birthdayMessage: string;
  birthdayBonusStamps: number;
  quietFrom: string;
  quietUntil: string;
  weeklyLimit: "one" | "two" | "unlimited";
}

export interface ReviewSettings {
  googleReviewUrl: string;
  shopLocationQuery?: string;
  askAfterEnabled: boolean;
  askAfterVisit: number;
}

export interface PrivateReviewFeedback {
  id: string;
  rating: number;
  feedback: string;
  customerName: string;
  customerPhone: string;
  createdAt: string;
  resolved?: boolean;
}

export interface StampTransactionLog {
  id: string;
  pass_id: string;
  program_id: string;
  customer_name: string;
  source: "staff" | "kiosk" | "kiosk_pin_override";
  is_manual_override: boolean;
  note: string;
  created_at: string;
}

export interface BillingState {
  plan: "starter" | "unlimited";
  tier?: "pro";
  interval?: "monthly" | "yearly";
  paymentMethod?: "upi" | "card" | "razorpay";
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  activatedAt?: string;
}

export interface MerchantMetadata {
  ownerName: string;
  category: string;
  address: string;
  hours: string;
  celebrationMessage: string;
  referralEnabled: boolean;
  referralBonusStamps: number;
  passRedemptions: Record<string, number>;
  kioskPin: string;
  kioskPinConfigured: boolean;
  kioskCooldownMinutes: number;
  cooldownValue: number;
  cooldownUnit: CooldownUnit;
  kioskProgramId: string;
  kioskLastStamps: Record<string, number>;
  stampLogs: StampTransactionLog[];
  messaging: MessagingSettings;
  campaigns: MessageCampaign[];
  reviewSettings: ReviewSettings;
  privateReviews: PrivateReviewFeedback[];
  billing: BillingState;
}

export interface MerchantContext {
  configured: boolean;
  userId: string;
  userEmail: string;
  merchant: Merchant | null;
  program: LoyaltyProgram | null;
  programs: LoyaltyProgram[];
  programPassCounts: Record<string, number>;
  passes: CustomerPass[];
  metadata: MerchantMetadata;
  lanOrigin: string | null;
}

export function parseUserMetadata(
  raw: Record<string, unknown> | null | undefined
): MerchantMetadata {
  const um = raw ?? {};
  const rawPin =
    typeof um.kiosk_pin === "string"
      ? um.kiosk_pin
      : typeof um.pin_code === "string"
      ? um.pin_code
      : "";
  const digitsPin = rawPin.replace(/\D/g, "").slice(0, 4);
  const kioskPinConfigured = digitsPin.length === 4;
  const kioskPin = kioskPinConfigured ? digitsPin : "";

  const rawCooldown =
    typeof um.kiosk_cooldown_minutes === "number"
      ? um.kiosk_cooldown_minutes
      : Number(um.kiosk_cooldown_minutes);
  const kioskCooldownMinutes =
    rawCooldown === 15 || rawCooldown === 30 || rawCooldown === 60
      ? rawCooldown
      : 30;

  const hasExplicitCooldownValue =
    um.cooldown_value !== undefined && um.cooldown_value !== null;
  const cooldownValue = hasExplicitCooldownValue
    ? normalizeCooldownValue(um.cooldown_value, 30)
    : kioskCooldownMinutes;
  const cooldownUnit = normalizeCooldownUnit(um.cooldown_unit, "minutes");

  const kioskProgramId =
    typeof um.kiosk_program_id === "string" ? um.kiosk_program_id : "";

  const kioskLastStamps =
    (um.kiosk_last_stamps as Record<string, number> | undefined) ?? {};

  const stampLogs = Array.isArray(um.stamp_logs)
    ? (um.stamp_logs as StampTransactionLog[])
    : [];

  const rawMsg =
    (um.messaging_settings as Partial<MessagingSettings> | undefined) ?? {};
  const rawRev =
    (um.review_settings as Partial<ReviewSettings> | undefined) ?? {};
  const rawBill =
    (um.billing_state as Partial<BillingState> | undefined) ?? {};

  return {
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
    kioskPin,
    kioskPinConfigured,
    kioskCooldownMinutes,
    cooldownValue,
    cooldownUnit,
    kioskProgramId,
    kioskLastStamps,
    stampLogs,
    messaging: {
      slippingAwayEnabled:
        typeof rawMsg.slippingAwayEnabled === "boolean"
          ? rawMsg.slippingAwayEnabled
          : true,
      slippingAwayMessage:
        typeof rawMsg.slippingAwayMessage === "string" &&
        rawMsg.slippingAwayMessage.trim()
          ? rawMsg.slippingAwayMessage
          : "We miss you! Come by this week and get a bonus stamp.",
      birthdayEnabled:
        typeof rawMsg.birthdayEnabled === "boolean"
          ? rawMsg.birthdayEnabled
          : true,
      birthdayMessage:
        typeof rawMsg.birthdayMessage === "string" &&
        rawMsg.birthdayMessage.trim()
          ? rawMsg.birthdayMessage
          : "Happy birthday! A bonus stamp is on your card.",
      birthdayBonusStamps:
        typeof rawMsg.birthdayBonusStamps === "number"
          ? Math.max(1, Math.min(5, rawMsg.birthdayBonusStamps))
          : 1,
      quietFrom:
        typeof rawMsg.quietFrom === "string" ? rawMsg.quietFrom : "21:00",
      quietUntil:
        typeof rawMsg.quietUntil === "string" ? rawMsg.quietUntil : "09:00",
      weeklyLimit:
        rawMsg.weeklyLimit === "two" || rawMsg.weeklyLimit === "unlimited"
          ? rawMsg.weeklyLimit
          : "one",
    },
    campaigns: Array.isArray(um.message_campaigns)
      ? (um.message_campaigns as MessageCampaign[])
      : [],
    reviewSettings: {
      googleReviewUrl:
        typeof rawRev.googleReviewUrl === "string" ? rawRev.googleReviewUrl : "",
      shopLocationQuery:
        typeof rawRev.shopLocationQuery === "string"
          ? rawRev.shopLocationQuery
          : "",
      askAfterEnabled:
        typeof rawRev.askAfterEnabled === "boolean"
          ? rawRev.askAfterEnabled
          : true,
      askAfterVisit:
        typeof rawRev.askAfterVisit === "number"
          ? Math.max(1, Math.min(10, rawRev.askAfterVisit))
          : 2,
    },
    privateReviews: Array.isArray(um.private_reviews)
      ? (um.private_reviews as PrivateReviewFeedback[])
      : [],
    billing: {
      plan:
        rawBill.plan === "unlimited" ||
        (rawBill as Record<string, unknown>).plan === "pro" ||
        um.plan === "pro"
          ? "unlimited"
          : "starter",
      tier: rawBill.tier === "pro" || um.plan === "pro" ? "pro" : undefined,
      interval:
        rawBill.interval === "yearly" || rawBill.interval === "monthly"
          ? rawBill.interval
          : undefined,
      paymentMethod:
        rawBill.paymentMethod === "upi" ||
        rawBill.paymentMethod === "card" ||
        rawBill.paymentMethod === "razorpay"
          ? rawBill.paymentMethod
          : undefined,
      razorpayOrderId:
        typeof rawBill.razorpayOrderId === "string"
          ? rawBill.razorpayOrderId
          : undefined,
      razorpayPaymentId:
        typeof rawBill.razorpayPaymentId === "string"
          ? rawBill.razorpayPaymentId
          : undefined,
      activatedAt:
        typeof rawBill.activatedAt === "string" ? rawBill.activatedAt : undefined,
    },
  };
}

export async function getMerchantMetadataByUserId(
  merchantUserId: string
): Promise<MerchantMetadata> {
  if (!isSupabaseAdminConfigured() || !merchantUserId) {
    return parseUserMetadata(null);
  }
  try {
    const admin = createAdminClient();
    const { data } = await admin.auth.admin.getUserById(merchantUserId);
    return parseUserMetadata(
      (data?.user?.user_metadata as Record<string, unknown> | undefined) ?? null
    );
  } catch {
    return parseUserMetadata(null);
  }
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
      programs: [],
      programPassCounts: {},
      passes: [],
      metadata: parseUserMetadata(null),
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
      programs: [],
      programPassCounts: {},
      passes: [],
      metadata: parseUserMetadata(null),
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

  const { data: programRows } = await dbClient
    .from("loyalty_programs")
    .select("*")
    .eq("merchant_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  const programs = (programRows as LoyaltyProgram[]) ?? [];

  let activeProgramIdFromCookie = "";
  try {
    const cookieStore = await cookies();
    activeProgramIdFromCookie =
      cookieStore.get("nextvisit_active_program")?.value ?? "";
  } catch {
    activeProgramIdFromCookie = "";
  }

  const program =
    (activeProgramIdFromCookie
      ? programs.find((p) => p.id === activeProgramIdFromCookie)
      : undefined) ??
    programs[0] ??
    null;

  const programPassCounts: Record<string, number> = {};
  if (programs.length > 0) {
    const { data: countRows } = await dbClient
      .from("customer_passes")
      .select("program_id")
      .in(
        "program_id",
        programs.map((p) => p.id)
      );
    for (const row of (countRows as Array<{ program_id: string }> | null) ?? []) {
      programPassCounts[row.program_id] =
        (programPassCounts[row.program_id] ?? 0) + 1;
    }
  }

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

  return {
    configured: true,
    userId: user.id,
    userEmail: user.email ?? "",
    merchant: merchant ?? null,
    program,
    programs,
    programPassCounts,
    passes,
    metadata: parseUserMetadata(um),
    lanOrigin: getLanOrigin(3000),
  };
}

export function buildUpdatedStampAuditMetadata(
  rawUm: Record<string, unknown>,
  entry: {
    passId: string;
    programId: string;
    customerName: string;
    source: "staff" | "kiosk" | "kiosk_pin_override";
    isManualOverride: boolean;
    note: string;
    nowMs: number;
  }
): Record<string, unknown> {
  const existingLastStamps =
    (rawUm.kiosk_last_stamps as Record<string, number> | undefined) ?? {};
  // Retain timestamps up to 400 days to support month-based cooldown windows
  const cutoff = entry.nowMs - 400 * 24 * 60 * 60 * 1000;
  const prunedLastStamps: Record<string, number> = {};
  for (const [id, ts] of Object.entries(existingLastStamps)) {
    if (typeof ts === "number" && ts > cutoff) {
      prunedLastStamps[id] = ts;
    }
  }
  prunedLastStamps[entry.passId] = entry.nowMs;

  const existingLogs = Array.isArray(rawUm.stamp_logs)
    ? (rawUm.stamp_logs as StampTransactionLog[])
    : [];

  const nextLog: StampTransactionLog = {
    id: `${entry.nowMs}-${entry.passId.slice(0, 8)}`,
    pass_id: entry.passId,
    program_id: entry.programId,
    customer_name: entry.customerName,
    source: entry.source,
    is_manual_override: entry.isManualOverride,
    note: entry.note,
    created_at: new Date(entry.nowMs).toISOString(),
  };

  return {
    ...rawUm,
    kiosk_last_stamps: prunedLastStamps,
    stamp_logs: [nextLog, ...existingLogs].slice(0, 200),
  };
}
