import { NextResponse } from "next/server";
import { createSafeClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import {
  createLocationForMerchant,
  getLocationsForMerchant,
  parseMultiStoreConfig,
  resolveUserMerchantMembership,
  type StoreLocation,
} from "@/lib/multistore";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 }
    );
  }

  try {
    const supabase = await createSafeClient();
    if (!supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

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
    const merchantId = membership?.merchantId ?? user.id;
    const locations = await getLocationsForMerchant(merchantId);
    const filtered = membership?.assignedLocationId
      ? locations.filter((l) => l.id === membership.assignedLocationId)
      : locations;

    return NextResponse.json({ locations: filtered });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 }
    );
  }

  try {
    const supabase = await createSafeClient();
    if (!supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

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

    if (membership && membership.role !== "owner") {
      return NextResponse.json(
        { error: "Only the shop owner can add new locations." },
        { status: 403 }
      );
    }

    const merchantId = membership?.merchantId ?? user.id;
    const dbClient = isSupabaseAdminConfigured() ? createAdminClient() : supabase;

    const { data: merchantRow } = await dbClient
      .from("merchants")
      .select("*")
      .eq("id", merchantId)
      .maybeSingle();

    const multiStore = parseMultiStoreConfig(
      merchantRow as Record<string, unknown> | null,
      user.user_metadata as Record<string, unknown> | null
    );

    if (!multiStore.isMultiStoreEnabled) {
      return NextResponse.json(
        {
          error:
            "Upgrade to Multi-Store & Team Access to add additional branch locations.",
          code: "MULTI_STORE_REQUIRED",
        },
        { status: 403 }
      );
    }

    const body = (await request.json()) as {
      name?: string;
      address?: string;
      googleReviewUrl?: string;
      kioskPin?: string;
    };

    const result = await createLocationForMerchant(
      merchantId,
      {
        name: body.name ?? "",
        address: body.address,
        googleReviewUrl: body.googleReviewUrl,
        kioskPin: body.kioskPin,
      },
      multiStore.maxLocations
    );

    if (!result.location) {
      return NextResponse.json(
        {
          error: result.error || "Could not create branch.",
          code: result.status === 403 ? "STORE_LIMIT_REACHED" : undefined,
        },
        { status: result.status ?? 400 }
      );
    }

    return NextResponse.json({ ok: true, location: result.location }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 }
    );
  }

  try {
    const supabase = await createSafeClient();
    if (!supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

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

    if (membership && membership.role === "staff") {
      return NextResponse.json(
        { error: "Staff members cannot edit location settings." },
        { status: 403 }
      );
    }

    const body = (await request.json()) as {
      locationId?: string;
      name?: string;
      address?: string;
      googleReviewUrl?: string;
      kioskPin?: string;
    };

    const locationId = body.locationId?.trim() ?? "";
    if (!locationId) {
      return NextResponse.json(
        { error: "locationId is required." },
        { status: 400 }
      );
    }

    if (
      membership?.assignedLocationId &&
      membership.assignedLocationId !== locationId
    ) {
      return NextResponse.json(
        { error: "Forbidden: you are not assigned to this branch." },
        { status: 403 }
      );
    }

    const merchantId = membership?.merchantId ?? user.id;
    const cleanPin =
      typeof body.kioskPin === "string"
        ? body.kioskPin.replace(/\D/g, "").slice(0, 4)
        : undefined;

    if (body.kioskPin && cleanPin !== "" && cleanPin?.length !== 4) {
      return NextResponse.json(
        { error: "Branch Kiosk PIN must be 4 digits." },
        { status: 400 }
      );
    }

    const dbClient = isSupabaseAdminConfigured() ? createAdminClient() : supabase;

    const patchFields: Record<string, unknown> = {};
    if (typeof body.name === "string" && body.name.trim()) {
      patchFields.name = body.name.trim();
    }
    if (typeof body.address === "string") {
      patchFields.address = body.address.trim() || null;
    }
    if (typeof body.googleReviewUrl === "string") {
      patchFields.google_review_url = body.googleReviewUrl.trim() || null;
    }
    if (cleanPin !== undefined) {
      patchFields.kiosk_pin = cleanPin || null;
    }

    const { data: updated, error: updateErr } = await dbClient
      .from("locations")
      .update(patchFields)
      .eq("id", locationId)
      .eq("merchant_id", merchantId)
      .select("*")
      .maybeSingle<StoreLocation>();

    if (!updateErr && updated) {
      return NextResponse.json({ ok: true, location: updated });
    }

    // Metadata fallback
    if (isSupabaseAdminConfigured()) {
      const admin = createAdminClient();
      const { data: ownerRes } = await admin.auth.admin.getUserById(merchantId);
      const um =
        (ownerRes?.user?.user_metadata as Record<string, unknown> | undefined) ??
        {};
      const rawList = Array.isArray(um.locations_list)
        ? (um.locations_list as StoreLocation[])
        : [];
      let matched: StoreLocation | null = null;
      const nextList = rawList.map((loc) => {
        if (loc.id !== locationId) return loc;
        matched = {
          ...loc,
          ...(typeof patchFields.name === "string"
            ? { name: patchFields.name }
            : {}),
          ...(patchFields.address !== undefined
            ? { address: patchFields.address as string | null }
            : {}),
          ...(patchFields.google_review_url !== undefined
            ? { google_review_url: patchFields.google_review_url as string | null }
            : {}),
          ...(patchFields.kiosk_pin !== undefined
            ? { kiosk_pin: patchFields.kiosk_pin as string | null }
            : {}),
        };
        return matched;
      });
      if (matched) {
        await admin.auth.admin.updateUserById(merchantId, {
          user_metadata: {
            ...um,
            locations_list: nextList,
          },
        });
        return NextResponse.json({ ok: true, location: matched });
      }
    }

    return NextResponse.json(
      { error: updateErr?.message || "Branch location not found." },
      { status: 404 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
