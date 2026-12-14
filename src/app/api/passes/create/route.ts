import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/supabase/env";
import { createWalletPass } from "@/lib/wallet-api";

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
    };

    const programId = body.programId?.trim() ?? "";
    const customerName = body.customerName?.trim() ?? "";
    const customerPhone = body.customerPhone?.trim() ?? "";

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

    const { data: insertedPass, error: insertError } = await dbClient
      .from("customer_passes")
      .insert({
        program_id: program.id,
        customer_name: customerName,
        customer_phone: customerPhone,
        current_stamps: 0,
      })
      .select("*")
      .single();

    if (insertError || !insertedPass) {
      return NextResponse.json(
        { error: insertError?.message || "Failed to create customer pass." },
        { status: 500 }
      );
    }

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
        currentStamps: 0,
        stampsRequired: program.stamps_required,
        rewardTitle: program.reward_title,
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

    return NextResponse.json({
      pass: updatedPass ?? { ...insertedPass, wallet_pass_id: wallet.serialNumber },
      program,
      merchant,
      wallet,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
