import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/supabase/env";
import { evaluateCooldown, type CooldownCheckResult } from "@/lib/cooldown";
import { getMerchantMetadataByUserId, parseUserMetadata } from "@/lib/merchant-data";
import { resolveUserMerchantMembership } from "@/lib/multistore";

export async function GET(
  _request: Request,
  context: { params: Promise<{ programId: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 }
    );
  }

  try {
    const { programId } = await context.params;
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

    const dbClient = isSupabaseAdminConfigured() ? createAdminClient() : supabase;

    const { data: program } = await dbClient
      .from("loyalty_programs")
      .select("id")
      .eq("id", programId)
      .eq("merchant_id", merchantOwnerId)
      .maybeSingle();

    if (!program) {
      return NextResponse.json({ error: "Program not found." }, { status: 404 });
    }

    const { data: passes, error: passesError } = await dbClient
      .from("customer_passes")
      .select("*")
      .eq("program_id", programId)
      .order("created_at", { ascending: false })
      .limit(100);

    if (passesError) {
      return NextResponse.json(
        { error: passesError.message },
        { status: 500 }
      );
    }

    const parsedMeta =
      merchantOwnerId === user.id
        ? parseUserMetadata((user.user_metadata ?? {}) as Record<string, unknown>)
        : await getMerchantMetadataByUserId(merchantOwnerId);
    const passRedemptions = parsedMeta.passRedemptions;
    const cooldowns: Record<string, CooldownCheckResult> = {};
    const nowMs = Date.now();
    for (const p of passes ?? []) {
      const check = evaluateCooldown(
        parsedMeta.kioskLastStamps[p.id],
        parsedMeta.cooldownValue,
        parsedMeta.cooldownUnit,
        nowMs
      );
      if (check.active) {
        cooldowns[p.id] = check;
      }
    }

    return NextResponse.json({
      passes: passes ?? [],
      passRedemptions,
      cooldowns,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
