import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import { getMerchantMetadataByUserId } from "@/lib/merchant-data";
import {
  buildBranchGeofenceLocations,
  getLocationsForMerchant,
  isMissingLocationColumnError,
  parseLocationMappingMetadata,
  resolveProgramLocationId,
} from "@/lib/multistore";
import { resolveReviewAndLocationInput } from "@/lib/reviews";
import { createWalletPass, updateWalletPass } from "@/lib/wallet-api";
import type { CustomerPass } from "@/types/loyalty";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function parseOptionalDateOfBirth(raw: unknown): {
  value: string | null;
  error?: string;
} {
  if (typeof raw !== "string" || !raw.trim()) {
    return { value: null };
  }
  const clean = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return { value: null, error: "Date of birth must be in YYYY-MM-DD format." };
  }
  const [y, m, d] = clean.split("-").map(Number);
  const parsed = new Date(Date.UTC(y, m - 1, d));
  if (
    parsed.getUTCFullYear() !== y ||
    parsed.getUTCMonth() !== m - 1 ||
    parsed.getUTCDate() !== d
  ) {
    return { value: null, error: "Please enter a valid date of birth." };
  }
  return { value: clean };
}

function isMissingDobColumnError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  const code = (err.code ?? "").toUpperCase();
  const msg = (err.message ?? "").toLowerCase();
  return (
    (code === "42703" || code === "PGRST204") &&
    msg.includes("date_of_birth")
  );
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 }
    );
  }

  try {
    const body = (await request.json()) as {
      programId?: string;
      customerName?: string;
      customerPhone?: string;
      dateOfBirth?: string | null;
      refPassId?: string;
    };

    const programId = body.programId?.trim() ?? "";
    const customerName = body.customerName?.trim() ?? "";
    const customerPhone = body.customerPhone?.trim() ?? "";
    const refPassId = body.refPassId?.trim() ?? "";
    const dobParsed = parseOptionalDateOfBirth(body.dateOfBirth);

    if (dobParsed.error) {
      return NextResponse.json({ error: dobParsed.error }, { status: 400 });
    }

    if (!programId || !customerName || !customerPhone) {
      return NextResponse.json(
        { error: "Program ID, customer name, and phone number are required." },
        { status: 400 }
      );
    }

    const dbClient = isSupabaseAdminConfigured()
      ? createAdminClient()
      : await createClient();

    const { data: program, error: programError } = await dbClient
      .from("loyalty_programs")
      .select("*, merchants(*)")
      .eq("id", programId)
      .single();

    if (programError || !program || !program.merchants) {
      return NextResponse.json(
        { error: "Loyalty program not found." },
        { status: 404 }
      );
    }

    const merchant = Array.isArray(program.merchants)
      ? program.merchants[0]
      : program.merchants;

    const merchantMeta = await getMerchantMetadataByUserId(program.merchant_id);

    let rawOwnerUm: Record<string, unknown> = {};
    if (isSupabaseAdminConfigured()) {
      try {
        const { data: ownerRes } =
          await createAdminClient().auth.admin.getUserById(program.merchant_id);
        rawOwnerUm =
          (ownerRes?.user?.user_metadata as Record<string, unknown> | undefined) ??
          {};
      } catch {
        rawOwnerUm = {};
      }
    }
    const { locationProgramMap, passLocationMap } =
      parseLocationMappingMetadata(rawOwnerUm);
    const locations = await getLocationsForMerchant(
      program.merchant_id,
      rawOwnerUm
    );
    const defaultLocId =
      locations.find((l) => l.is_default)?.id ?? locations[0]?.id ?? null;
    const branchLocationId = resolveProgramLocationId(
      program,
      locationProgramMap,
      defaultLocId
    );
    const branchLocation = branchLocationId
      ? locations.find((l) => l.id === branchLocationId)
      : undefined;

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

    // Validate referral if ?ref=[passId] was passed
    let referrerPass: CustomerPass | null = null;
    let bonusStamps = 0;

    if (refPassId && UUID_REGEX.test(refPassId)) {
      if (merchantMeta.referralEnabled) {
        const { data: foundRef } = await dbClient
          .from("customer_passes")
          .select("*")
          .eq("id", refPassId)
          .eq("program_id", program.id)
          .maybeSingle<CustomerPass>();

        if (foundRef) {
          referrerPass = foundRef;
          bonusStamps = Math.max(1, merchantMeta.referralBonusStamps || 1);
        }
      }
    }

    const initialStamps = referrerPass ? bonusStamps : 0;

    let { data: insertedPass, error: insertError } = await dbClient
      .from("customer_passes")
      .insert({
        program_id: program.id,
        location_id: branchLocationId,
        customer_name: customerName,
        customer_phone: customerPhone,
        ...(dobParsed.value ? { date_of_birth: dobParsed.value } : {}),
        current_stamps: initialStamps,
      })
      .select("*")
      .single();

    let usedFallbackPassLocMap = false;
    if (
      insertError &&
      (isMissingLocationColumnError(insertError) ||
        isMissingDobColumnError(insertError))
    ) {
      const missingLoc = isMissingLocationColumnError(insertError);
      const missingDob = isMissingDobColumnError(insertError);
      if (missingLoc) {
        usedFallbackPassLocMap = true;
      }

      const fallbackRes = await dbClient
        .from("customer_passes")
        .insert({
          program_id: program.id,
          ...(!missingLoc ? { location_id: branchLocationId } : {}),
          customer_name: customerName,
          customer_phone: customerPhone,
          ...(!missingDob && dobParsed.value
            ? { date_of_birth: dobParsed.value }
            : {}),
          current_stamps: initialStamps,
        })
        .select("*")
        .single();
      insertedPass = fallbackRes.data;
      insertError = fallbackRes.error;

      // Second retry if both location_id and date_of_birth were missing simultaneously
      if (insertError && isMissingDobColumnError(insertError)) {
        const bareRes = await dbClient
          .from("customer_passes")
          .insert({
            program_id: program.id,
            customer_name: customerName,
            customer_phone: customerPhone,
            current_stamps: initialStamps,
          })
          .select("*")
          .single();
        insertedPass = bareRes.data;
        insertError = bareRes.error;
      }
    }

    if (insertError || !insertedPass) {
      return NextResponse.json(
        { error: insertError?.message || "Failed to create customer pass." },
        { status: 500 }
      );
    }

    if (usedFallbackPassLocMap && branchLocationId && isSupabaseAdminConfigured()) {
      try {
        await createAdminClient().auth.admin.updateUserById(program.merchant_id, {
          user_metadata: {
            ...rawOwnerUm,
            pass_location_map: {
              ...passLocationMap,
              [insertedPass.id]: branchLocationId,
            },
          },
        });
      } catch {
        // Non-fatal fallback
      }
    }

    const geofenceLocations = buildBranchGeofenceLocations(
      locations,
      merchant.shop_name,
      branchLocationId
    );

    let wallet;
    try {
      wallet = await createWalletPass({
        passId: insertedPass.id,
        programId: program.id,
        shopName: merchant.shop_name,
        brandColor: merchant.brand_color,
        logoUrl: merchant.logo_url,
        customerName: insertedPass.customer_name,
        customerPhone: insertedPass.customer_phone,
        currentStamps: initialStamps,
        stampsRequired: program.stamps_required,
        rewardTitle: program.reward_title,
        googleReviewUrl: resolvedReviewUrl || null,
        geofenceLocations,
        action: "create",
      });
    } catch (walletErr) {
      await dbClient.from("customer_passes").delete().eq("id", insertedPass.id);
      throw walletErr;
    }

    const { data: updatedPass } = await dbClient
      .from("customer_passes")
      .update({ wallet_pass_id: wallet.serialNumber })
      .eq("id", insertedPass.id)
      .select("*")
      .single();

    // Award bonus stamps to the referring friend's pass
    let referralApplied = false;
    if (referrerPass && bonusStamps > 0) {
      const nextReferrerStamps =
        (referrerPass.current_stamps ?? 0) + bonusStamps;
      const { error: refUpdateErr } = await dbClient
        .from("customer_passes")
        .update({ current_stamps: nextReferrerStamps })
        .eq("id", referrerPass.id);

      if (!refUpdateErr) {
        referralApplied = true;
        try {
          await updateWalletPass(referrerPass.wallet_pass_id, {
            passId: referrerPass.id,
            programId: program.id,
            shopName: merchant.shop_name,
            brandColor: merchant.brand_color,
            logoUrl: merchant.logo_url,
            customerName: referrerPass.customer_name,
            customerPhone: referrerPass.customer_phone,
            currentStamps: nextReferrerStamps,
            stampsRequired: program.stamps_required,
            rewardTitle: program.reward_title,
            googleReviewUrl: resolvedReviewUrl || null,
            geofenceLocations,
            action: "stamp",
            customChangeMessage: `${customerName} joined using your invite link! +${bonusStamps} bonus stamp added at ${merchant.shop_name}.`,
          });
        } catch {
          // Ignore wallet push error after DB update succeeds
        }
      }
    }

    return NextResponse.json({
      pass: updatedPass ?? {
        ...insertedPass,
        wallet_pass_id: wallet.serialNumber,
      },
      program,
      merchant,
      wallet,
      referralApplied,
      referralBonus: referralApplied ? bonusStamps : 0,
      referrerName: referralApplied ? referrerPass?.customer_name : null,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
