import { randomUUID } from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import {
  isGoogleWalletDirectConfigured,
  isMockWalletMode,
  updateWalletPass,
} from "@/lib/wallet-api";
import {
  parseUserMetadata,
  type AudienceSegment,
  type MessageCampaign,
} from "@/lib/merchant-data";
import { resolveReviewAndLocationInput } from "@/lib/reviews";
import {
  buildBranchGeofenceLocations,
  getLocationsForMerchant,
  parseLocationMappingMetadata,
  parseMultiStoreConfig,
  resolvePassLocationId,
  resolveProgramLocationId,
  resolveUserMerchantMembership,
} from "@/lib/multistore";
import {
  resolveMerchantPushAssets,
  sendWebPushToCustomerSubscriptions,
} from "@/lib/web-push";
import type { CustomerPass, LoyaltyProgram, Merchant } from "@/types/loyalty";

const TWENTY_ONE_DAYS_MS = 21 * 24 * 60 * 60 * 1000;

export interface WalletDeliveryDiagnostic {
  passId: string;
  customerName: string;
  status: number;
  error: string;
}

export async function POST(request: Request) {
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

    const membership = await resolveUserMerchantMembership(
      user.id,
      user.email ?? ""
    );
    if (membership && membership.role !== "owner") {
      return NextResponse.json(
        { error: "Only the shop owner can send broadcast messages." },
        { status: 403 }
      );
    }

    const body = (await request.json()) as {
      message?: string;
      segment?: AudienceSegment;
      bonusStampAdded?: boolean;
      status?: "sent" | "scheduled" | "draft";
      scheduledFor?: string;
      locationId?: string | null;
    };

    const message = body.message?.trim() ?? "";
    const segment: AudienceSegment =
      body.segment === "reward_waiting" || body.segment === "slipping_away"
        ? body.segment
        : "everyone";
    const status =
      body.status === "scheduled" || body.status === "draft"
        ? body.status
        : "sent";
    const bonusStampAdded = Boolean(body.bonusStampAdded);

    if (!message) {
      return NextResponse.json(
        { error: "Write a message before sending or saving." },
        { status: 400 }
      );
    }

    const dbClient = isSupabaseAdminConfigured() ? createAdminClient() : supabase;

    const { data: merchant } = await dbClient
      .from("merchants")
      .select("*")
      .eq("id", user.id)
      .maybeSingle<Merchant>();

    const { data: allProgramRows } = await dbClient
      .from("loyalty_programs")
      .select("*")
      .eq("merchant_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100);

    const rawUm = (user.user_metadata ?? {}) as Record<string, unknown>;
    const multiStore = parseMultiStoreConfig(
      merchant as Record<string, unknown> | null,
      rawUm
    );
    const { locationProgramMap, passLocationMap } =
      parseLocationMappingMetadata(rawUm);
    const locations = await getLocationsForMerchant(user.id, rawUm);
    const defaultLocId =
      locations.find((l) => l.is_default)?.id ?? locations[0]?.id ?? null;

    let activeLocationId: string | null =
      locations.length === 1 ? locations[0].id : null;
    if (locations.length > 1) {
      const requestedLoc = body.locationId?.trim() || "";
      if (requestedLoc && locations.some((l) => l.id === requestedLoc)) {
        activeLocationId = requestedLoc;
      } else if (multiStore.isMultiStoreEnabled) {
        try {
          const cookieStore = await cookies();
          const cookieLoc =
            cookieStore.get("nextvisit_active_location")?.value ?? "";
          if (cookieLoc && locations.some((l) => l.id === cookieLoc)) {
            activeLocationId = cookieLoc;
          }
        } catch {
          activeLocationId = null;
        }
      }
    }

    const allPrograms = ((allProgramRows as LoyaltyProgram[]) ?? []).map((p) => ({
      ...p,
      location_id: resolveProgramLocationId(
        p,
        locationProgramMap,
        defaultLocId
      ),
    }));

    const scopedPrograms = activeLocationId
      ? allPrograms.filter((p) => p.location_id === activeLocationId)
      : allPrograms;

    const program = scopedPrograms[0] ?? allPrograms[0] ?? null;

    if (!merchant || !program) {
      return NextResponse.json(
        { error: "Launch your card before sending messages." },
        { status: 404 }
      );
    }

    const targetProgramIds = (
      scopedPrograms.length > 0 ? scopedPrograms : [program]
    ).map((p) => p.id);

    const { data: passRows } = await dbClient
      .from("customer_passes")
      .select("*")
      .in("program_id", targetProgramIds)
      .order("created_at", { ascending: false })
      .limit(300);

    const progLocById = new Map<string, string | null>();
    for (const p of allPrograms) {
      progLocById.set(p.id, p.location_id ?? null);
    }

    const allPasses = ((passRows as CustomerPass[]) ?? []).filter((pass) => {
      if (!activeLocationId) return true;
      const progLoc = progLocById.get(pass.program_id) ?? null;
      return (
        resolvePassLocationId(pass, progLoc, passLocationMap) ===
        activeLocationId
      );
    });
    const cutoff = Date.now() - TWENTY_ONE_DAYS_MS;

    const targets = allPasses.filter((pass) => {
      if (segment === "reward_waiting") {
        return pass.current_stamps >= program.stamps_required;
      }
      if (segment === "slipping_away") {
        return new Date(pass.created_at).getTime() < cutoff;
      }
      return true;
    });

    const mockModeOnly = isMockWalletMode() && !isGoogleWalletDirectConfigured();
    const updatedPasses: CustomerPass[] = [];
    const deliveryErrors: WalletDeliveryDiagnostic[] = [];
    let deliveredCount = 0;
    let webPushSummary = {
      configured: false,
      totalTargets: 0,
      sentCount: 0,
      failedCount: 0,
      removedCount: 0,
      errors: [] as string[],
    };

    const parsedMeta = parseUserMetadata(user.user_metadata);
    const resolvedReviewUrl = resolveReviewAndLocationInput(
      parsedMeta.reviewSettings.googleReviewUrl ||
        parsedMeta.reviewSettings.shopLocationQuery ||
        "",
      parsedMeta.reviewSettings.shopLocationQuery || ""
    ).googleReviewUrl;

    if (status === "sent") {
      const changeMessage = bonusStampAdded
        ? `${message} (+1 bonus stamp added at ${merchant.shop_name})`
        : message;

      if (mockModeOnly && targets.length > 0) {
        console.warn(
          `[Messages/Send] MOCK_WALLET_MODE=true and no direct Google Wallet creds configured. Skipping live Android push for ${targets.length} passes.`
        );
      }

      for (const pass of targets) {
        let nextStamps = pass.current_stamps;
        let currentPass = pass;

        if (bonusStampAdded) {
          nextStamps = pass.current_stamps + 1;
          const { data: stamped } = await dbClient
            .from("customer_passes")
            .update({ current_stamps: nextStamps })
            .eq("id", pass.id)
            .select("*")
            .maybeSingle<CustomerPass>();
          if (stamped) {
            currentPass = stamped;
            updatedPasses.push(stamped);
          }
        }

        try {
          const passBranchId =
            resolvePassLocationId(
              currentPass,
              progLocById.get(currentPass.program_id) ?? null,
              passLocationMap
            ) ?? activeLocationId;
          const geofenceLocations = buildBranchGeofenceLocations(
            locations,
            merchant.shop_name,
            passBranchId
          );

          const result = await updateWalletPass(currentPass.wallet_pass_id, {
            passId: currentPass.id,
            programId: program.id,
            shopName: merchant.shop_name,
            brandColor: merchant.brand_color,
            logoUrl: merchant.logo_url,
            customerName: currentPass.customer_name,
            customerPhone: currentPass.customer_phone,
            currentStamps: nextStamps,
            stampsRequired: program.stamps_required,
            rewardTitle: program.reward_title,
            googleReviewUrl: resolvedReviewUrl || null,
            geofenceLocations,
            action: "broadcast",
            customChangeMessage: changeMessage,
          });

          const googleFailed =
            result.googleWalletResponse && !result.googleWalletResponse.ok;

          if (result.synced && !googleFailed) {
            deliveredCount += 1;
          } else {
            const errText =
              result.syncError ||
              (googleFailed
                ? `Google Wallet HTTP ${result.googleWalletResponse?.status}: ${result.googleWalletResponse?.body}`
                : "Wallet sync reported failure.");
            console.error(
              `[Messages/Send] Delivery failure for passId=${currentPass.id}:`,
              errText
            );
            deliveryErrors.push({
              passId: currentPass.id,
              customerName: currentPass.customer_name,
              status:
                result.googleWalletResponse?.status || result.syncStatus || 0,
              error: errText,
            });
          }
        } catch (walletErr) {
          const errMsg =
            walletErr instanceof Error
              ? walletErr.message
              : "Wallet provider request failed.";
          console.error(
            `[Messages/Send] Exception sending to passId=${currentPass.id}:`,
            errMsg
          );
          deliveryErrors.push({
            passId: currentPass.id,
            customerName: currentPass.customer_name,
            status: 0,
            error: errMsg,
          });
        }
      }

      try {
        const { iconUrl, badgeUrl } = resolveMerchantPushAssets({
          shopName: merchant.shop_name,
          brandColor: merchant.brand_color,
          logoUrl: merchant.logo_url,
        });
        webPushSummary = await sendWebPushToCustomerSubscriptions({
          merchantId: merchant.id,
          cardId: targetProgramIds.length === 1 ? program.id : undefined,
          locationId: activeLocationId,
          customerIds: targets.map((t) => t.id),
          title: merchant.shop_name,
          body: message,
          icon: iconUrl,
          badge: badgeUrl,
          urlForCustomer: (cid, pid) =>
            `/join/${pid}?passId=${encodeURIComponent(cid)}`,
        });
      } catch {
        // Non-fatal web push failure
      }
    }

    const campaign: MessageCampaign = {
      id: randomUUID(),
      message,
      segment,
      recipientCount: targets.length,
      bonusStampAdded,
      status,
      scheduledFor: body.scheduledFor?.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    const existingUm = (user.user_metadata ?? {}) as Record<string, unknown>;
    const prevCampaigns = Array.isArray(existingUm.message_campaigns)
      ? (existingUm.message_campaigns as MessageCampaign[])
      : [];
    const nextCampaigns = [campaign, ...prevCampaigns].slice(0, 25);

    const nextMetadata = {
      ...existingUm,
      message_campaigns: nextCampaigns,
    };

    if (isSupabaseAdminConfigured()) {
      await createAdminClient().auth.admin.updateUserById(user.id, {
        user_metadata: nextMetadata,
      });
    } else {
      await supabase.auth.updateUser({ data: nextMetadata });
    }

    return NextResponse.json({
      ok: true,
      campaign,
      sentCount: status === "sent" ? deliveredCount : 0,
      failedCount: status === "sent" ? deliveryErrors.length : 0,
      targetCount: targets.length,
      mockMode: mockModeOnly,
      googleWalletDirectConfigured: isGoogleWalletDirectConfigured(),
      deliveryErrors: deliveryErrors.slice(0, 5),
      webPush: webPushSummary,
      updatedPasses,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
