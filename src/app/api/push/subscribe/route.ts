import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createSafeClient } from "@/lib/supabase/server";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import {
  getLocationsForMerchant,
  parseLocationMappingMetadata,
  resolvePassLocationId,
  resolveProgramLocationId,
} from "@/lib/multistore";
import { savePushSubscription } from "@/lib/web-push";
import type { CustomerPass, LoyaltyProgram } from "@/types/loyalty";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 }
    );
  }

  try {
    const body = (await request.json()) as {
      customerId?: string;
      passId?: string;
      cardId?: string;
      locationId?: string | null;
      subscription?: {
        endpoint?: string;
        keys?: {
          p256dh?: string;
          auth?: string;
        };
      };
    };

    const resolvedPassId = String(body.passId || body.customerId || "").trim();
    const requestedLocationId = body.locationId?.trim() || null;
    const endpoint = String(body.subscription?.endpoint ?? "").trim();
    const p256dh = String(body.subscription?.keys?.p256dh ?? "").trim();
    const auth = String(body.subscription?.keys?.auth ?? "").trim();

    if (!resolvedPassId || !endpoint || !p256dh || !auth) {
      return NextResponse.json(
        { error: "passId and valid push subscription keys are required." },
        { status: 400 }
      );
    }

    const dbClient = isSupabaseAdminConfigured()
      ? createAdminClient()
      : await createSafeClient();

    if (!dbClient) {
      return NextResponse.json(
        { error: "Database unavailable." },
        { status: 500 }
      );
    }

    const { data: passRow, error: passErr } = await dbClient
      .from("customer_passes")
      .select("*, loyalty_programs(*)")
      .eq("id", resolvedPassId)
      .maybeSingle();

    if (passErr || !passRow || !passRow.loyalty_programs) {
      return NextResponse.json(
        { error: "Customer loyalty pass not found." },
        { status: 404 }
      );
    }

    const program = (
      Array.isArray(passRow.loyalty_programs)
        ? passRow.loyalty_programs[0]
        : passRow.loyalty_programs
    ) as LoyaltyProgram;

    let ownerUm: Record<string, unknown> | null = null;
    if (isSupabaseAdminConfigured()) {
      try {
        const { data: ownerRes } =
          await createAdminClient().auth.admin.getUserById(program.merchant_id);
        ownerUm =
          (ownerRes?.user?.user_metadata as Record<string, unknown> | undefined) ??
          null;
      } catch {
        ownerUm = null;
      }
    }

    const locations = await getLocationsForMerchant(program.merchant_id, ownerUm);
    const defaultLocId =
      locations.find((l) => l.is_default)?.id ?? locations[0]?.id ?? null;
    const { locationProgramMap, passLocationMap } =
      parseLocationMappingMetadata(ownerUm);
    const progLocId = resolveProgramLocationId(
      program,
      locationProgramMap,
      defaultLocId
    );
    const passLocId = resolvePassLocationId(
      passRow as CustomerPass,
      progLocId,
      passLocationMap
    );

    // Pre-select single location automatically, or honor pass/program location
    const resolvedLocationId =
      locations.length === 1
        ? locations[0].id
        : requestedLocationId && locations.some((l) => l.id === requestedLocationId)
        ? requestedLocationId
        : passLocId;

    await savePushSubscription({
      merchant_id: program.merchant_id,
      card_id: program.id,
      customer_id: passRow.id,
      pass_id: passRow.id,
      location_id: resolvedLocationId,
      endpoint,
      p256dh,
      auth,
    });

    return NextResponse.json({
      ok: true,
      passId: passRow.id,
      locationId: resolvedLocationId,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Could not save push subscription.",
      },
      { status: 500 }
    );
  }
}
