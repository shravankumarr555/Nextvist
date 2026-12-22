import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import {
  normalizeCooldownUnit,
  normalizeCooldownValue,
  type CooldownUnit,
} from "@/lib/cooldown";
import type {
  BillingState,
  MessageCampaign,
  MessagingSettings,
  PrivateReviewFeedback,
  ReviewSettings,
} from "@/lib/merchant-data";

export async function PATCH(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 }
    );
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as {
      address?: string;
      hours?: string;
      celebrationMessage?: string;
      referralEnabled?: boolean;
      referralBonusStamps?: number;
      ownerName?: string;
      kioskPin?: string;
      kioskCooldownMinutes?: number;
      cooldownValue?: number;
      cooldownUnit?: CooldownUnit;
      kioskProgramId?: string;
      messagingSettings?: Partial<MessagingSettings>;
      campaigns?: MessageCampaign[];
      reviewSettings?: Partial<ReviewSettings>;
      resolveReviewId?: string;
      billingState?: Partial<BillingState>;
    };

    const existingUm = (user.user_metadata ?? {}) as Record<string, unknown>;

    const nextMessaging = body.messagingSettings
      ? {
          ...((existingUm.messaging_settings as Record<string, unknown>) ?? {}),
          ...body.messagingSettings,
        }
      : undefined;

    const nextReviewSettings = body.reviewSettings
      ? {
          ...((existingUm.review_settings as Record<string, unknown>) ?? {}),
          ...body.reviewSettings,
        }
      : undefined;

    const nextBillingState = body.billingState
      ? {
          ...((existingUm.billing_state as Record<string, unknown>) ?? {}),
          ...body.billingState,
        }
      : undefined;

    let nextPrivateReviews: PrivateReviewFeedback[] | undefined;
    if (body.resolveReviewId && Array.isArray(existingUm.private_reviews)) {
      nextPrivateReviews = (
        existingUm.private_reviews as PrivateReviewFeedback[]
      ).map((r) =>
        r.id === body.resolveReviewId ? { ...r, resolved: !r.resolved } : r
      );
    }

    const digitsPin =
      typeof body.kioskPin === "string"
        ? body.kioskPin.replace(/\D/g, "").slice(0, 4)
        : "";

    const hasCooldownValue =
      typeof body.cooldownValue === "number" ||
      (typeof body.cooldownValue === "string" && body.cooldownValue !== "");
    const nextCooldownValue = hasCooldownValue
      ? normalizeCooldownValue(body.cooldownValue, 30)
      : undefined;
    const nextCooldownUnit =
      typeof body.cooldownUnit === "string"
        ? normalizeCooldownUnit(body.cooldownUnit, "minutes")
        : undefined;

    const nextMetadata = {
      ...existingUm,
      ...(typeof body.address === "string"
        ? { address: body.address.trim() }
        : {}),
      ...(typeof body.hours === "string" ? { hours: body.hours.trim() } : {}),
      ...(typeof body.celebrationMessage === "string"
        ? { celebration_message: body.celebrationMessage.trim() }
        : {}),
      ...(typeof body.referralEnabled === "boolean"
        ? { referral_enabled: body.referralEnabled }
        : {}),
      ...(typeof body.referralBonusStamps === "number"
        ? {
            referral_bonus_stamps: Math.max(
              1,
              Math.min(5, body.referralBonusStamps)
            ),
          }
        : {}),
      ...(typeof body.ownerName === "string"
        ? { owner_name: body.ownerName.trim() }
        : {}),
      ...(digitsPin.length === 4 ? { kiosk_pin: digitsPin } : {}),
      ...(body.kioskCooldownMinutes === 15 ||
      body.kioskCooldownMinutes === 30 ||
      body.kioskCooldownMinutes === 60
        ? { kiosk_cooldown_minutes: body.kioskCooldownMinutes }
        : {}),
      ...(typeof nextCooldownValue === "number"
        ? { cooldown_value: nextCooldownValue }
        : {}),
      ...(nextCooldownUnit ? { cooldown_unit: nextCooldownUnit } : {}),
      ...(typeof body.kioskProgramId === "string"
        ? { kiosk_program_id: body.kioskProgramId.trim() }
        : {}),
      ...(nextMessaging ? { messaging_settings: nextMessaging } : {}),
      ...(Array.isArray(body.campaigns)
        ? { message_campaigns: body.campaigns.slice(0, 25) }
        : {}),
      ...(nextReviewSettings ? { review_settings: nextReviewSettings } : {}),
      ...(nextPrivateReviews ? { private_reviews: nextPrivateReviews } : {}),
      ...(nextBillingState ? { billing_state: nextBillingState } : {}),
    };

    if (isSupabaseAdminConfigured()) {
      const { error } = await createAdminClient().auth.admin.updateUserById(
        user.id,
        { user_metadata: nextMetadata }
      );
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
    } else {
      const { error } = await supabase.auth.updateUser({ data: nextMetadata });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
    }

    return NextResponse.json({ ok: true, metadata: nextMetadata });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
