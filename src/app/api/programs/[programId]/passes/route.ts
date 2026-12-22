import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/supabase/env";
import { evaluateCooldown, type CooldownCheckResult } from "@/lib/cooldown";
import { parseUserMetadata } from "@/lib/merchant-data";
import {
  getLocationsForMerchant,
  parseLocationMappingMetadata,
  parseMultiStoreConfig,
  resolvePassLocationId,
  resolveProgramLocationId,
  resolveUserMerchantMembership,
} from "@/lib/multistore";
import type { CustomerPass, LoyaltyProgram } from "@/types/loyalty";

export async function GET(
  request: Request,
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
    const { searchParams } = new URL(request.url);
    const wantsAllLocations = searchParams.get("all") === "1";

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

    const dbClient = isSupabaseAdminConfigured() ? createAdminClient() : supabase;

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

    const parsedMeta = parseUserMetadata(rawOwnerUm);
    const { data: merchantRow } = await dbClient
      .from("merchants")
      .select("*")
      .eq("id", merchantOwnerId)
      .maybeSingle();

    const multiStore = parseMultiStoreConfig(
      merchantRow as Record<string, unknown> | null,
      rawOwnerUm
    );

    const { locationProgramMap, passLocationMap } =
      parseLocationMappingMetadata(rawOwnerUm);
    const locations = await getLocationsForMerchant(merchantOwnerId, rawOwnerUm);
    const defaultLocId =
      locations.find((l) => l.is_default)?.id ?? locations[0]?.id ?? null;

    let activeLocationId = assignedLocationId;
    if (!activeLocationId && multiStore.isMultiStoreEnabled && !wantsAllLocations) {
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

    const { data: allProgramRows } = await dbClient
      .from("loyalty_programs")
      .select("*")
      .eq("merchant_id", merchantOwnerId);

    const allPrograms = ((allProgramRows as LoyaltyProgram[]) ?? []).map((p) => ({
      ...p,
      location_id: resolveProgramLocationId(
        p,
        locationProgramMap,
        defaultLocId
      ),
    }));

    const requestedProgram = allPrograms.find((p) => p.id === programId);
    if (!requestedProgram) {
      return NextResponse.json({ error: "Program not found." }, { status: 404 });
    }

    if (
      assignedLocationId &&
      requestedProgram.location_id &&
      requestedProgram.location_id !== assignedLocationId
    ) {
      return NextResponse.json(
        { error: "Forbidden: program belongs to another branch." },
        { status: 403 }
      );
    }

    let targetPrograms = [requestedProgram];
    if (activeLocationId) {
      targetPrograms = allPrograms.filter(
        (p) => p.location_id === activeLocationId
      );
    } else if (wantsAllLocations && !assignedLocationId) {
      targetPrograms = allPrograms;
    }

    const targetProgramIds = targetPrograms.map((p) => p.id);
    if (targetProgramIds.length === 0) {
      return NextResponse.json({
        passes: [],
        passRedemptions: parsedMeta.passRedemptions,
        cooldowns: {},
      });
    }

    const { data: rawPasses, error: passesError } = await dbClient
      .from("customer_passes")
      .select("*")
      .in("program_id", targetProgramIds)
      .order("created_at", { ascending: false })
      .limit(200);

    if (passesError) {
      return NextResponse.json(
        { error: passesError.message },
        { status: 500 }
      );
    }

    const progLocById = new Map<string, string | null>();
    for (const p of targetPrograms) {
      progLocById.set(p.id, p.location_id ?? null);
    }

    const passes = ((rawPasses as CustomerPass[]) ?? []).filter((pass) => {
      if (!activeLocationId) return true;
      const progLoc = progLocById.get(pass.program_id) ?? null;
      return (
        resolvePassLocationId(pass, progLoc, passLocationMap) ===
        activeLocationId
      );
    });

    const passRedemptions = parsedMeta.passRedemptions;
    const cooldowns: Record<string, CooldownCheckResult> = {};
    const nowMs = Date.now();
    for (const p of passes) {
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
      passes,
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
