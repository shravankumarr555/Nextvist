import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createSafeClient } from "@/lib/supabase/server";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import { verifyKioskStampToken } from "@/lib/kiosk-token";
import {
  buildUpdatedStampAuditMetadata,
  parseUserMetadata,
} from "@/lib/merchant-data";
import {
  buildBranchGeofenceLocations,
  getLocationsForMerchant,
  isMissingLocationColumnError,
  parseLocationMappingMetadata,
  resolveProgramLocationId,
} from "@/lib/multistore";
import { evaluateCooldown } from "@/lib/cooldown";
import { getMemberCode } from "@/lib/colors";
import { resolveReviewAndLocationInput } from "@/lib/reviews";
import { createWalletPass, updateWalletPass } from "@/lib/wallet-api";
import {
  resolveMerchantPushAssets,
  sendWebPushToCustomerSubscriptions,
} from "@/lib/web-push";
import type { CustomerPass, LoyaltyProgram, Merchant } from "@/types/loyalty";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 }
    );
  }

  try {
    const body = (await request.json()) as {
      token?: string;
      passId?: string;
      query?: string;
      customerName?: string;
      customerPhone?: string;
    };

    const token = String(body.token ?? "").trim();
    if (!token) {
      return NextResponse.json(
        { error: "Missing counter QR token." },
        { status: 400 }
      );
    }

    const verification = await verifyKioskStampToken(token);
    if (!verification.valid) {
      return NextResponse.json({ error: verification.error }, { status: 401 });
    }

    const { pid: programId, mid: merchantId, lid: tokenLocationId, sc: tokenStoreCode } =
      verification.payload;
    const dbClient = isSupabaseAdminConfigured()
      ? createAdminClient()
      : await createSafeClient();

    if (!dbClient) {
      return NextResponse.json(
        { error: "Database unavailable." },
        { status: 500 }
      );
    }

    const { data: programRow, error: programError } = await dbClient
      .from("loyalty_programs")
      .select("*, merchants(*)")
      .eq("id", programId)
      .eq("merchant_id", merchantId)
      .maybeSingle();

    if (programError || !programRow || !programRow.merchants) {
      return NextResponse.json(
        { error: "Loyalty card not found." },
        { status: 404 }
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

    // Load merchant metadata for cooldown + review link
    let rawMerchantUm: Record<string, unknown> = {};
    if (isSupabaseAdminConfigured()) {
      try {
        const { data: userRes } = await createAdminClient().auth.admin.getUserById(
          merchantId
        );
        rawMerchantUm =
          (userRes?.user?.user_metadata as Record<string, unknown> | undefined) ??
          {};
      } catch {
        rawMerchantUm = {};
      }
    }

    const merchantMeta = parseUserMetadata(rawMerchantUm);
    const { locationProgramMap, passLocationMap } =
      parseLocationMappingMetadata(rawMerchantUm);
    const locations = await getLocationsForMerchant(merchantId, rawMerchantUm);
    const defaultLocId =
      locations.find((l) => l.is_default)?.id ?? locations[0]?.id ?? null;
    const branchLocationId =
      tokenLocationId ||
      resolveProgramLocationId(program, locationProgramMap, defaultLocId);
    const branchLocation = branchLocationId
      ? locations.find((l) => l.id === branchLocationId)
      : undefined;

    const geofenceLocations = buildBranchGeofenceLocations(
      locations,
      merchant.shop_name,
      branchLocationId
    );

    const resolvedReviewUrl = resolveReviewAndLocationInput(
      branchLocation?.google_review_url?.trim() ||
        merchantMeta.reviewSettings.googleReviewUrl ||
        branchLocation?.address?.trim() ||
        merchantMeta.reviewSettings.shopLocationQuery ||
        "",
      branchLocation?.address?.trim() ||
        merchantMeta.reviewSettings.shopLocationQuery ||
        ""
    ).googleReviewUrl;

    let targetPass: CustomerPass | null = null;
    let isNewPass = false;

    const requestedPassId = String(body.passId ?? "").trim();
    const rawQuery = String(body.query ?? "").trim();
    const customerName = String(body.customerName ?? "").trim();
    const customerPhone = String(body.customerPhone ?? "").trim();

    if (requestedPassId) {
      const { data } = await dbClient
        .from("customer_passes")
        .select("*")
        .eq("id", requestedPassId)
        .eq("program_id", program.id)
        .maybeSingle<CustomerPass>();
      targetPass = data ?? null;
    } else if (rawQuery) {
      const { data: candidates } = await dbClient
        .from("customer_passes")
        .select("*")
        .eq("program_id", program.id)
        .order("created_at", { ascending: false })
        .limit(200);

      const cleanQuery = rawQuery.replace(/\s+/g, "").toLowerCase();
      const queryDigits = rawQuery.replace(/\D/g, "");

      targetPass =
        ((candidates as CustomerPass[] | null) ?? []).find((p) => {
          const codeMatch = getMemberCode(p.id).toLowerCase() === cleanQuery;
          const phoneDigits = p.customer_phone.replace(/\D/g, "");
          const phoneMatch =
            queryDigits.length >= 4 &&
            (phoneDigits === queryDigits ||
              phoneDigits.endsWith(queryDigits) ||
              queryDigits.endsWith(phoneDigits));
          return codeMatch || phoneMatch;
        }) ?? null;

      if (!targetPass) {
        return NextResponse.json(
          {
            error:
              "No card matched that phone number or code. Switch to 'New Customer' to join and get your first stamp.",
          },
          { status: 404 }
        );
      }
    } else if (customerName && customerPhone) {
      const phoneDigits = customerPhone.replace(/\D/g, "");
      const { data: existingRows } = await dbClient
        .from("customer_passes")
        .select("*")
        .eq("program_id", program.id)
        .order("created_at", { ascending: false })
        .limit(200);

      if (phoneDigits.length >= 4 && existingRows) {
        targetPass =
          (existingRows as CustomerPass[]).find((p) => {
            const pDigits = p.customer_phone.replace(/\D/g, "");
            return (
              pDigits === phoneDigits ||
              (pDigits.length >= 7 &&
                phoneDigits.length >= 7 &&
                pDigits.slice(-10) === phoneDigits.slice(-10))
            );
          }) ?? null;
      }

      if (!targetPass) {
        const newPassId = randomUUID();
        const walletDraft = await createWalletPass({
          passId: newPassId,
          programId: program.id,
          shopName: merchant.shop_name,
          brandColor: merchant.brand_color,
          logoUrl: merchant.logo_url,
          customerName,
          customerPhone,
          currentStamps: 0,
          stampsRequired: program.stamps_required,
          rewardTitle: program.reward_title,
          googleReviewUrl: resolvedReviewUrl || null,
          geofenceLocations,
          action: "create",
        });

        let { data: inserted, error: insertError } = await dbClient
          .from("customer_passes")
          .insert({
            id: newPassId,
            program_id: program.id,
            location_id: branchLocationId,
            customer_name: customerName,
            customer_phone: customerPhone,
            current_stamps: 0,
            wallet_pass_id: walletDraft.serialNumber,
          })
          .select("*")
          .single<CustomerPass>();

        let usedPassLocFallback = false;
        if (insertError && isMissingLocationColumnError(insertError)) {
          usedPassLocFallback = true;
          const plainRes = await dbClient
            .from("customer_passes")
            .insert({
              id: newPassId,
              program_id: program.id,
              customer_name: customerName,
              customer_phone: customerPhone,
              current_stamps: 0,
              wallet_pass_id: walletDraft.serialNumber,
            })
            .select("*")
            .single<CustomerPass>();
          inserted = plainRes.data;
          insertError = plainRes.error;
        }

        if (insertError || !inserted) {
          return NextResponse.json(
            { error: insertError?.message || "Failed to create your card." },
            { status: 500 }
          );
        }

        if (
          usedPassLocFallback &&
          branchLocationId &&
          isSupabaseAdminConfigured()
        ) {
          try {
            await createAdminClient().auth.admin.updateUserById(merchantId, {
              user_metadata: {
                ...rawMerchantUm,
                pass_location_map: {
                  ...passLocationMap,
                  [inserted.id]: branchLocationId,
                },
              },
            });
          } catch {
            // Non-fatal fallback
          }
        }

        targetPass = inserted;
        isNewPass = true;
      }
    } else {
      return NextResponse.json(
        { error: "Enter your phone number or sign up to collect a stamp." },
        { status: 400 }
      );
    }

    if (!targetPass) {
      return NextResponse.json(
        { error: "Could not find your pass for this shop." },
        { status: 404 }
      );
    }

    // Strict cooldown enforcement for customer rotating-QR scans (never bypassable)
    const nowMs = Date.now();
    const lastStampedAt = merchantMeta.kioskLastStamps[targetPass.id];
    const cooldownCheck = !isNewPass
      ? evaluateCooldown(
          lastStampedAt,
          merchantMeta.cooldownValue,
          merchantMeta.cooldownUnit,
          nowMs
        )
      : null;

    if (cooldownCheck?.active) {
      return NextResponse.json(
        {
          error: cooldownCheck.kioskMessage,
          code: "COOLDOWN_ACTIVE",
          remainingMs: cooldownCheck.remainingMs,
          humanDuration: cooldownCheck.humanDuration,
          availableAtLabel: cooldownCheck.availableAtLabel,
          nextAllowedAt: cooldownCheck.nextAllowedAt,
          pass: targetPass,
        },
        { status: 429 }
      );
    }

    const nextStamps = targetPass.current_stamps + 1;
    const { data: updatedPass, error: updateError } = await dbClient
      .from("customer_passes")
      .update({ current_stamps: nextStamps })
      .eq("id", targetPass.id)
      .select("*")
      .single<CustomerPass>();

    if (updateError || !updatedPass) {
      return NextResponse.json(
        { error: updateError?.message || "Failed to add stamp." },
        { status: 500 }
      );
    }

    // Record cooldown timestamp + stamp log in merchant metadata
    if (isSupabaseAdminConfigured()) {
      try {
        const nextUm = buildUpdatedStampAuditMetadata(rawMerchantUm, {
          passId: updatedPass.id,
          programId: program.id,
          customerName: updatedPass.customer_name,
          source: "kiosk",
          isManualOverride: false,
          note: isNewPass
            ? "New enrollment + first kiosk stamp"
            : tokenStoreCode
            ? `Kiosk rotating QR scan (${tokenStoreCode})`
            : "Kiosk rotating QR scan",
          locationId: tokenLocationId ?? null,
          storeCode: tokenStoreCode ?? null,
          nowMs,
        });

        await createAdminClient().auth.admin.updateUserById(merchantId, {
          user_metadata: nextUm,
        });
      } catch {
        // Non-fatal cooldown persistence failure
      }
    }

    try {
      await dbClient.from("stamp_events").insert({
        merchant_id: merchantId,
        program_id: program.id,
        pass_id: updatedPass.id,
        location_id: tokenLocationId ?? null,
        event_type: "stamp",
        source: "kiosk",
        is_manual_override: false,
        note: tokenStoreCode
          ? `Kiosk rotating QR scan (${tokenStoreCode})`
          : "Kiosk rotating QR scan",
      });
    } catch {
      // Table may not exist yet
    }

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
    } catch {
      wallet = null;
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
        locationId: branchLocationId,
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

    return NextResponse.json({
      pass: updatedPass,
      program,
      merchant,
      wallet,
      isNewPass,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
