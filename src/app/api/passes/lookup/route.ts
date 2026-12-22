import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/supabase/env";
import { getMemberCode } from "@/lib/colors";
import { evaluateCooldown } from "@/lib/cooldown";
import {
  getMerchantMetadataByUserId,
  parseUserMetadata,
} from "@/lib/merchant-data";
import {
  getLocationsForMerchant,
  parseLocationMappingMetadata,
  resolvePassLocationId,
  resolveProgramLocationId,
  resolveUserMerchantMembership,
} from "@/lib/multistore";
import type { CustomerPass, LoyaltyProgram } from "@/types/loyalty";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const rawQuery = searchParams.get("q")?.trim() ?? "";

    if (!rawQuery) {
      return NextResponse.json(
        { error: "Pass ID, member code, or phone number is required." },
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

    const { locationProgramMap, passLocationMap } =
      parseLocationMappingMetadata(rawOwnerUm);
    const locations = await getLocationsForMerchant(merchantOwnerId, rawOwnerUm);
    const defaultLocId =
      locations.find((l) => l.is_default)?.id ?? locations[0]?.id ?? null;

    // Fetch all loyalty programs owned by this merchant
    const { data: programs, error: progError } = await dbClient
      .from("loyalty_programs")
      .select("*, merchants(*)")
      .eq("merchant_id", merchantOwnerId);

    if (progError || !programs || programs.length === 0) {
      return NextResponse.json(
        { error: "No loyalty program found for your account." },
        { status: 404 }
      );
    }

    const scopedPrograms = assignedLocationId
      ? programs.filter(
          (p) =>
            resolveProgramLocationId(
              p as LoyaltyProgram,
              locationProgramMap,
              defaultLocId
            ) === assignedLocationId
        )
      : programs;

    const programIds = scopedPrograms.map((p) => p.id);
    if (programIds.length === 0) {
      return NextResponse.json(
        { error: "No loyalty card found for your assigned branch." },
        { status: 404 }
      );
    }

    // Normalize scanned QR payload (supports plain UUID, nextvisit://pass/<uuid>, or fourthvisit://pass/<uuid>)
    const normalizedId = rawQuery
      .replace(/^(?:nextvisit|fourthvisit):\/\/pass\//i, "")
      .trim();

    let matchedPass: CustomerPass | null = null;

    if (UUID_REGEX.test(normalizedId)) {
      const { data } = await dbClient
        .from("customer_passes")
        .select("*")
        .eq("id", normalizedId)
        .in("program_id", programIds)
        .maybeSingle();
      matchedPass = data;
    }

    if (!matchedPass) {
      const { data: candidatePasses } = await dbClient
        .from("customer_passes")
        .select("*")
        .in("program_id", programIds)
        .order("created_at", { ascending: false })
        .limit(200);

      if (candidatePasses) {
        const branchFiltered = assignedLocationId
          ? candidatePasses.filter((cp) => {
              const prog = scopedPrograms.find((p) => p.id === cp.program_id);
              const progLocId = prog
                ? resolveProgramLocationId(
                    prog as LoyaltyProgram,
                    locationProgramMap,
                    defaultLocId
                  )
                : defaultLocId;
              return (
                resolvePassLocationId(
                  cp as CustomerPass,
                  progLocId,
                  passLocationMap
                ) === assignedLocationId
              );
            })
          : candidatePasses;

        const cleanQuery = rawQuery.replace(/\s+/g, "").toLowerCase();
        matchedPass =
          branchFiltered.find((p) => {
            const codeMatch =
              getMemberCode(p.id).toLowerCase() === cleanQuery;
            const phoneDigits = p.customer_phone.replace(/\D/g, "");
            const queryDigits = rawQuery.replace(/\D/g, "");
            const phoneMatch =
              queryDigits.length >= 4 && phoneDigits.includes(queryDigits);
            const nameMatch =
              p.customer_name.toLowerCase() === rawQuery.toLowerCase();
            return codeMatch || phoneMatch || nameMatch;
          }) ?? null;
      }
    }

    if (matchedPass && assignedLocationId) {
      const currentMatched = matchedPass;
      const prog = scopedPrograms.find((p) => p.id === currentMatched.program_id);
      const progLocId = prog
        ? resolveProgramLocationId(
            prog as LoyaltyProgram,
            locationProgramMap,
            defaultLocId
          )
        : defaultLocId;
      const passLocId = resolvePassLocationId(
        matchedPass as CustomerPass,
        progLocId,
        passLocationMap
      );
      if (passLocId !== assignedLocationId) {
        matchedPass = null;
      }
    }

    if (!matchedPass) {
      return NextResponse.json(
        { error: "No matching customer pass found for your shop." },
        { status: 404 }
      );
    }

    const program = programs.find((p) => p.id === matchedPass.program_id)!;
    const merchant = Array.isArray(program.merchants)
      ? program.merchants[0]
      : program.merchants;

    const parsedMeta =
      merchantOwnerId === user.id
        ? parseUserMetadata((user.user_metadata ?? {}) as Record<string, unknown>)
        : await getMerchantMetadataByUserId(merchantOwnerId);
    const passRedemptions = parsedMeta.passRedemptions;
    const cooldown = evaluateCooldown(
      parsedMeta.kioskLastStamps[matchedPass.id],
      parsedMeta.cooldownValue,
      parsedMeta.cooldownUnit
    );

    return NextResponse.json({
      pass: matchedPass,
      program,
      merchant,
      redeemedCount: passRedemptions[matchedPass.id] ?? 0,
      cooldown,
      role: membership?.role ?? "owner",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
