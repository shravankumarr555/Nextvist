import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/supabase/env";
import {
  buildUpdatedStampAuditMetadata,
  parseUserMetadata,
} from "@/lib/merchant-data";
import {
  buildBranchGeofenceLocations,
  getLocationsForMerchant,
  parseLocationMappingMetadata,
  resolvePassLocationId,
  resolveProgramLocationId,
  resolveUserMerchantMembership,
} from "@/lib/multistore";
import type { CustomerPass, LoyaltyProgram } from "@/types/loyalty";
import { evaluateCooldown } from "@/lib/cooldown";
import { resolveReviewAndLocationInput } from "@/lib/reviews";
import { updateWalletPass } from "@/lib/wallet-api";
import {
  resolveMerchantPushAssets,
  sendWebPushToCustomerSubscriptions,
} from "@/lib/web-push";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 }
    );
  }

  try {
    const body = (await request.json()) as {
      passId?: string;
      source?: "staff" | "kiosk";
      programId?: string;
      locationId?: string;
      storeCode?: string;
      overrideCooldown?: boolean;
      kioskPin?: string;
    };
    const passId = body.passId?.trim() ?? "";
    const isKioskSource = body.source === "kiosk";
    const expectedProgramId = body.programId?.trim() ?? "";
    const requestedLocationId = body.locationId?.trim() || null;
    const requestedStoreCode = body.storeCode?.trim() || null;
    const wantsOverride = body.overrideCooldown === true;
    const submittedPin = String(body.kioskPin ?? "").replace(/\D/g, "").slice(0, 4);

    if (!passId) {
      return NextResponse.json(
        { error: "passId is required." },
        { status: 400 }
      );
    }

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
    const merchantOwnerId = membership?.merchantId ?? user.id;
    const memberRole = membership?.role ?? "owner";
    const assignedLocationId = membership?.assignedLocationId ?? null;

    if (assignedLocationId && requestedLocationId && requestedLocationId !== assignedLocationId) {
      return NextResponse.json(
        { error: "Forbidden: your account can only stamp for your assigned branch." },
        { status: 403 }
      );
    }

    if (wantsOverride && !isKioskSource && memberRole === "staff") {
      return NextResponse.json(
        { error: "Staff members cannot override cooldowns. Ask a Manager or Owner." },
        { status: 403 }
      );
    }

    const effectiveLocationId = assignedLocationId ?? requestedLocationId;

    const dbClient = isSupabaseAdminConfigured() ? createAdminClient() : supabase;

    const { data: passRow, error: passError } = await dbClient
      .from("customer_passes")
      .select("*, loyalty_programs(*, merchants(*))")
      .eq("id", passId)
      .single();

    if (passError || !passRow || !passRow.loyalty_programs) {
      return NextResponse.json(
        { error: "Customer pass not found." },
        { status: 404 }
      );
    }

    const program = Array.isArray(passRow.loyalty_programs)
      ? passRow.loyalty_programs[0]
      : passRow.loyalty_programs;

    if (program.merchant_id !== merchantOwnerId) {
      return NextResponse.json(
        { error: "Forbidden: pass belongs to another merchant." },
        { status: 403 }
      );
    }

    const merchant = Array.isArray(program.merchants)
      ? program.merchants[0]
      : program.merchants;

    if (isKioskSource && expectedProgramId && program.id !== expectedProgramId) {
      return NextResponse.json(
        {
          error:
            "This pass belongs to another loyalty card at this shop, not the card active on this tablet.",
        },
        { status: 403 }
      );
    }

    let rawOwnerUm = (user.user_metadata ?? {}) as Record<string, unknown>;
    if (merchantOwnerId !== user.id && isSupabaseAdminConfigured()) {
      try {
        const { data: ownerRes } =
          await createAdminClient().auth.admin.getUserById(merchantOwnerId);
        rawOwnerUm =
          (ownerRes?.user?.user_metadata as Record<string, unknown> | undefined) ??
          rawOwnerUm;
      } catch {
        // Fallback to user metadata
      }
    }

    const { locationProgramMap, passLocationMap } =
      parseLocationMappingMetadata(rawOwnerUm);
    const locations = await getLocationsForMerchant(merchantOwnerId, rawOwnerUm);
    const defaultLocId =
      locations.find((l) => l.is_default)?.id ?? locations[0]?.id ?? null;
    const progLocId = resolveProgramLocationId(
      program as LoyaltyProgram,
      locationProgramMap,
      defaultLocId
    );
    const passLocId = resolvePassLocationId(
      passRow as CustomerPass,
      progLocId,
      passLocationMap
    );

    if (assignedLocationId && passLocId && passLocId !== assignedLocationId) {
      return NextResponse.json(
        {
          error:
            "Forbidden: this customer pass belongs to another branch location.",
        },
        { status: 403 }
      );
    }

    const stampLocationId = effectiveLocationId ?? passLocId;
    const stampBranch = stampLocationId
      ? locations.find((l) => l.id === stampLocationId)
      : undefined;

    const parsedMeta = parseUserMetadata(rawOwnerUm);
    const nowMs = Date.now();
    const lastStampedAt = parsedMeta.kioskLastStamps[passRow.id];
    const cooldownCheck = evaluateCooldown(
      lastStampedAt,
      parsedMeta.cooldownValue,
      parsedMeta.cooldownUnit,
      nowMs
    );

    const canBypassCooldown =
      wantsOverride &&
      (!isKioskSource ||
        (parsedMeta.kioskPinConfigured && submittedPin === parsedMeta.kioskPin));

    if (cooldownCheck.active && !canBypassCooldown) {
      return NextResponse.json(
        {
          error: isKioskSource
            ? cooldownCheck.kioskMessage
            : cooldownCheck.ownerWarning,
          code: "COOLDOWN_ACTIVE",
          remainingMs: cooldownCheck.remainingMs,
          humanDuration: cooldownCheck.humanDuration,
          availableAtLabel: cooldownCheck.availableAtLabel,
          nextAllowedAt: cooldownCheck.nextAllowedAt,
          canOverride: !isKioskSource,
        },
        { status: 429 }
      );
    }

    const isManualOverride = Boolean(cooldownCheck.active && canBypassCooldown);
    const auditNote = isManualOverride
      ? "Manual override by owner"
      : isKioskSource
      ? "Counter tablet self-stamp"
      : "Staff counter stamp";

    const nextStamps = passRow.current_stamps + 1;

    const { data: updatedPass, error: updateError } = await dbClient
      .from("customer_passes")
      .update({ current_stamps: nextStamps })
      .eq("id", passRow.id)
      .select("*")
      .single();

    if (updateError || !updatedPass) {
      return NextResponse.json(
        { error: updateError?.message || "Failed to add stamp." },
        { status: 500 }
      );
    }

    const resolvedReviewUrl = resolveReviewAndLocationInput(
      stampBranch?.google_review_url?.trim() ||
        parsedMeta.reviewSettings.googleReviewUrl ||
        stampBranch?.address?.trim() ||
        parsedMeta.reviewSettings.shopLocationQuery ||
        "",
      stampBranch?.address?.trim() ||
        parsedMeta.reviewSettings.shopLocationQuery ||
        ""
    ).googleReviewUrl;

    try {
      const nextUm = buildUpdatedStampAuditMetadata(rawOwnerUm, {
        passId: updatedPass.id,
        programId: program.id,
        customerName: updatedPass.customer_name,
        source:
          isKioskSource && isManualOverride
            ? "kiosk_pin_override"
            : isKioskSource
            ? "kiosk"
            : "staff",
        isManualOverride,
        note: auditNote,
        locationId: stampLocationId,
        storeCode: requestedStoreCode ?? stampBranch?.store_code ?? null,
        nowMs,
      });
      if (isSupabaseAdminConfigured()) {
        await createAdminClient().auth.admin.updateUserById(merchantOwnerId, {
          user_metadata: nextUm,
        });
      } else {
        await supabase.auth.updateUser({ data: nextUm });
      }
    } catch {
      // Non-fatal cooldown/audit persistence error
    }

    // Optional SQL stamp_logs & stamp_events insert if tables exist in Supabase project
    try {
      await dbClient.from("stamp_logs").insert({
        merchant_id: merchantOwnerId,
        program_id: program.id,
        pass_id: updatedPass.id,
        location_id: stampLocationId,
        source:
          isKioskSource && isManualOverride
            ? "kiosk_pin_override"
            : isKioskSource
            ? "kiosk"
            : "staff",
        is_manual_override: isManualOverride,
        note: auditNote,
      });
    } catch {
      // Table may not exist; metadata audit log above always persists
    }

    try {
      await dbClient.from("stamp_events").insert({
        merchant_id: merchantOwnerId,
        program_id: program.id,
        pass_id: updatedPass.id,
        location_id: stampLocationId,
        event_type: "stamp",
        source:
          isKioskSource && isManualOverride
            ? "kiosk_pin_override"
            : isKioskSource
            ? "kiosk"
            : "staff",
        is_manual_override: isManualOverride,
        note: auditNote,
      });
    } catch {
      // Table may not exist yet
    }

    const geofenceLocations = buildBranchGeofenceLocations(
      locations,
      merchant.shop_name,
      stampLocationId
    );

    let wallet;
    try {
      wallet = await updateWalletPass(updatedPass.wallet_pass_id, {
        passId: updatedPass.id,
        programId: program.id,
        shopName: merchant.shop_name,
        brandColor: merchant.brand_color,
        logoUrl: merchant.logo_url,
        customerName: updatedPass.customer_name,
        customerPhone: updatedPass.customer_phone,
        currentStamps: updatedPass.current_stamps,
        stampsRequired: program.stamps_required,
        rewardTitle: program.reward_title,
        googleReviewUrl: resolvedReviewUrl || null,
        geofenceLocations,
        action: "stamp",
      });

      if (
        wallet.serialNumber &&
        wallet.serialNumber !== updatedPass.wallet_pass_id
      ) {
        await dbClient
          .from("customer_passes")
          .update({ wallet_pass_id: wallet.serialNumber })
          .eq("id", updatedPass.id);
        updatedPass.wallet_pass_id = wallet.serialNumber;
      }
    } catch (walletErr) {
      wallet = {
        walletPassId: updatedPass.wallet_pass_id ?? updatedPass.id,
        serialNumber: updatedPass.wallet_pass_id ?? updatedPass.id,
        appleWalletUrl: "",
        googleWalletUrl: "",
        googleSaveUrl: "",
        applePass: null,
        shareUrl: "",
        isMock: false,
        provider: "walletwallet",
        updatedAt: new Date().toISOString(),
        synced: false,
        syncError:
          walletErr instanceof Error
            ? walletErr.message
            : "Wallet sync failed.",
      };
    }

    try {
      const unlocked = updatedPass.current_stamps >= program.stamps_required;
      const { iconUrl, badgeUrl } = resolveMerchantPushAssets({
        shopName: merchant.shop_name,
        brandColor: merchant.brand_color,
        logoUrl: merchant.logo_url,
      });
      await sendWebPushToCustomerSubscriptions({
        merchantId: merchant.id,
        cardId: program.id,
        locationId: stampLocationId,
        customerIds: [updatedPass.id],
        title: unlocked
          ? `${merchant.shop_name} · Reward Unlocked!`
          : `${merchant.shop_name} · +1 Stamp Collected!`,
        body: unlocked
          ? `You've earned ${program.reward_title} (${updatedPass.current_stamps}/${program.stamps_required} stamps)!`
          : `You now have ${updatedPass.current_stamps} of ${program.stamps_required} stamps toward ${program.reward_title}.`,
        icon: iconUrl,
        badge: badgeUrl,
        urlForCustomer: (cid, pid) =>
          `/join/${pid}?passId=${encodeURIComponent(cid)}`,
      });
    } catch {
      // Non-fatal web push failure
    }

    const passRedemptions = parsedMeta.passRedemptions;

    return NextResponse.json({
      pass: updatedPass,
      program,
      merchant,
      wallet,
      redeemedCount: passRedemptions[updatedPass.id] ?? 0,
      isManualOverride,
      note: auditNote,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
