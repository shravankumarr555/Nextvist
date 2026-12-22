import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/supabase/env";
import { parseUserMetadata } from "@/lib/merchant-data";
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
    const body = (await request.json()) as { passId?: string };
    const passId = body.passId?.trim() ?? "";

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

    if (program.merchant_id !== user.id) {
      return NextResponse.json(
        { error: "Forbidden: pass belongs to another merchant." },
        { status: 403 }
      );
    }

    const merchant = Array.isArray(program.merchants)
      ? program.merchants[0]
      : program.merchants;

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

    const parsedMeta = parseUserMetadata(user.user_metadata);
    const resolvedReviewUrl = resolveReviewAndLocationInput(
      parsedMeta.reviewSettings.googleReviewUrl ||
        parsedMeta.reviewSettings.shopLocationQuery ||
        "",
      parsedMeta.reviewSettings.shopLocationQuery || ""
    ).googleReviewUrl;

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

    const passRedemptions =
      (user.user_metadata?.pass_redemptions as Record<string, number> | undefined) ??
      {};

    return NextResponse.json({
      pass: updatedPass,
      program,
      merchant,
      wallet,
      redeemedCount: passRedemptions[updatedPass.id] ?? 0,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
