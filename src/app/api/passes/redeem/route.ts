import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/supabase/env";
import { parseUserMetadata } from "@/lib/merchant-data";
import {
  buildBranchGeofenceLocations,
  getLocationsForMerchant,
  parseLocationMappingMetadata,
  resolvePassLocationId,
  resolveProgramLocationId,
  resolveUserMerchantMembership,
} from "@/lib/multistore";
import type { CustomerPass, LoyaltyProgram } from "@/types/loyalty";
import { resolveReviewAndLocationInput } from "@/lib/reviews";
import { updateWalletPass } from "@/lib/wallet-api";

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
      locationId?: string;
    };
    const passId = body.passId?.trim() ?? "";
    const requestedLocationId = body.locationId?.trim() || null;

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
    const assignedLocationId = membership?.assignedLocationId ?? null;

    if (assignedLocationId && requestedLocationId && requestedLocationId !== assignedLocationId) {
      return NextResponse.json(
        { error: "Forbidden: your account can only redeem at your assigned branch." },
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

    let rawOwnerUm = (user.user_metadata ?? {}) as Record<string, unknown>;
    if (merchantOwnerId !== user.id && isSupabaseAdminConfigured()) {
      try {
        const { data: ownerRes } =
          await createAdminClient().auth.admin.getUserById(merchantOwnerId);
        rawOwnerUm =
          (ownerRes?.user?.user_metadata as Record<string, unknown> | undefined) ??
          rawOwnerUm;
      } catch {
        // Fallback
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

    const redeemLocationId = effectiveLocationId ?? passLocId;
    const redeemBranch = redeemLocationId
      ? locations.find((l) => l.id === redeemLocationId)
      : undefined;

    if (passRow.current_stamps < program.stamps_required) {
      return NextResponse.json(
        {
          error: `Customer only has ${passRow.current_stamps}/${program.stamps_required} stamps.`,
        },
        { status: 400 }
      );
    }

    const merchant = Array.isArray(program.merchants)
      ? program.merchants[0]
      : program.merchants;

    const remainingStamps = Math.max(
      0,
      passRow.current_stamps - program.stamps_required
    );

    const { data: updatedPass, error: updateError } = await dbClient
      .from("customer_passes")
      .update({ current_stamps: remainingStamps })
      .eq("id", passRow.id)
      .select("*")
      .single();

    if (updateError || !updatedPass) {
      return NextResponse.json(
        { error: updateError?.message || "Failed to redeem reward." },
        { status: 500 }
      );
    }

    const parsedMeta = parseUserMetadata(rawOwnerUm);
    const resolvedReviewUrl = resolveReviewAndLocationInput(
      redeemBranch?.google_review_url?.trim() ||
        parsedMeta.reviewSettings.googleReviewUrl ||
        redeemBranch?.address?.trim() ||
        parsedMeta.reviewSettings.shopLocationQuery ||
        "",
      redeemBranch?.address?.trim() ||
        parsedMeta.reviewSettings.shopLocationQuery ||
        ""
    ).googleReviewUrl;

    const geofenceLocations = buildBranchGeofenceLocations(
      locations,
      merchant.shop_name,
      redeemLocationId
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
        action: "redeem",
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

    const existingRedemptions =
      (rawOwnerUm.pass_redemptions as Record<string, number> | undefined) ?? {};
    const nextRedeemedCount = (existingRedemptions[updatedPass.id] ?? 0) + 1;
    const updatedRedemptions = {
      ...existingRedemptions,
      [updatedPass.id]: nextRedeemedCount,
    };

    try {
      if (isSupabaseAdminConfigured()) {
        await createAdminClient().auth.admin.updateUserById(merchantOwnerId, {
          user_metadata: {
            ...rawOwnerUm,
            pass_redemptions: updatedRedemptions,
          },
        });
      } else {
        await supabase.auth.updateUser({
          data: { pass_redemptions: updatedRedemptions },
        });
      }
    } catch {
      // Non-fatal metadata tracking error
    }

    try {
      await dbClient.from("stamp_events").insert({
        merchant_id: merchantOwnerId,
        program_id: program.id,
        pass_id: updatedPass.id,
        location_id: effectiveLocationId,
        event_type: "redeem",
        source: "staff",
        is_manual_override: false,
        note: `Redeemed ${program.reward_title}`,
      });
    } catch {
      // Table may not exist yet
    }

    return NextResponse.json({
      pass: updatedPass,
      program,
      merchant,
      wallet,
      redeemedCount: nextRedeemedCount,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
