import { randomUUID } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { createSafeClient } from "@/lib/supabase/server";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import type { CustomerPass, LoyaltyProgram } from "@/types/loyalty";

export type StoreMemberRole = "owner" | "manager" | "staff";
export type StoreMemberStatus = "invited" | "active";

export interface MerchantMultiStoreConfig {
  isMultiStoreEnabled: boolean;
  maxLocations: number;
  extraLocationsCount: number;
}

export interface StoreLocation {
  id: string;
  merchant_id: string;
  store_code: string;
  name: string;
  address: string | null;
  google_review_url: string | null;
  kiosk_pin: string | null;
  latitude?: number | null;
  longitude?: number | null;
  geofence_message?: string | null;
  is_default: boolean;
  created_at: string;
}

export interface WalletGeofenceLocation {
  latitude: number;
  longitude: number;
  relevantText?: string;
}

export interface GeofenceMetadataEntry {
  latitude: number | null;
  longitude: number | null;
  geofence_message: string | null;
}

export function parseGeofenceCoords(input: {
  latitude?: unknown;
  longitude?: unknown;
  geofenceMessage?: unknown;
}): {
  latitude: number | null;
  longitude: number | null;
  geofenceMessage: string | null;
  error?: string;
} {
  const rawLat =
    typeof input.latitude === "number"
      ? String(input.latitude)
      : typeof input.latitude === "string"
        ? input.latitude.trim()
        : "";
  const rawLng =
    typeof input.longitude === "number"
      ? String(input.longitude)
      : typeof input.longitude === "string"
        ? input.longitude.trim()
        : "";
  const geofenceMessage =
    typeof input.geofenceMessage === "string"
      ? input.geofenceMessage.trim().slice(0, 180) || null
      : null;

  if (!rawLat && !rawLng) {
    return { latitude: null, longitude: null, geofenceMessage };
  }

  if (!rawLat || !rawLng) {
    return {
      latitude: null,
      longitude: null,
      geofenceMessage,
      error:
        "Please enter both latitude and longitude coordinates, or leave both blank.",
    };
  }

  const lat = Number(rawLat);
  const lng = Number(rawLng);

  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    return {
      latitude: null,
      longitude: null,
      geofenceMessage,
      error: "Latitude must be a valid number between -90 and 90.",
    };
  }

  if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
    return {
      latitude: null,
      longitude: null,
      geofenceMessage,
      error: "Longitude must be a valid number between -180 and 180.",
    };
  }

  return {
    latitude: Number(lat.toFixed(6)),
    longitude: Number(lng.toFixed(6)),
    geofenceMessage,
  };
}

export function isMissingGeofenceColumnError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  const code = (err.code ?? "").toUpperCase();
  const msg = (err.message ?? "").toLowerCase();
  return (
    code === "42703" ||
    code === "PGRST204" ||
    ((msg.includes("latitude") ||
      msg.includes("longitude") ||
      msg.includes("geofence_message")) &&
      (msg.includes("does not exist") || msg.includes("could not find")))
  );
}

export function getGeofenceMetaMap(
  rawUm: Record<string, unknown> | null | undefined
): Record<string, GeofenceMetadataEntry> {
  const raw = rawUm?.location_geofence_map;
  if (!raw || typeof raw !== "object") return {};
  const map: Record<string, GeofenceMetadataEntry> = {};
  for (const [id, entry] of Object.entries(raw)) {
    if (!entry || typeof entry !== "object") continue;
    const rec = entry as Record<string, unknown>;
    const lat =
      typeof rec.latitude === "number" && Number.isFinite(rec.latitude)
        ? rec.latitude
        : null;
    const lng =
      typeof rec.longitude === "number" && Number.isFinite(rec.longitude)
        ? rec.longitude
        : null;
    const msg =
      typeof rec.geofence_message === "string" && rec.geofence_message.trim()
        ? rec.geofence_message.trim()
        : null;
    map[id] = { latitude: lat, longitude: lng, geofence_message: msg };
  }
  return map;
}

export function buildBranchGeofenceLocations(
  locations: StoreLocation[],
  shopName: string,
  preferredLocationId?: string | null
): WalletGeofenceLocation[] {
  const ordered = [...locations].sort((a, b) => {
    if (preferredLocationId) {
      if (a.id === preferredLocationId && b.id !== preferredLocationId) return -1;
      if (b.id === preferredLocationId && a.id !== preferredLocationId) return 1;
    }
    if (a.is_default && !b.is_default) return -1;
    if (b.is_default && !a.is_default) return 1;
    return 0;
  });

  const seen = new Set<string>();
  const result: WalletGeofenceLocation[] = [];

  for (const loc of ordered) {
    const lat = loc.latitude != null ? Number(loc.latitude) : NaN;
    const lng = loc.longitude != null ? Number(loc.longitude) : NaN;
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      continue;
    }

    const key = `${lat.toFixed(6)},${lng.toFixed(6)}`;
    if (seen.has(key)) continue;
    seen.add(key);

    result.push({
      latitude: lat,
      longitude: lng,
      relevantText:
        loc.geofence_message?.trim() ||
        `You're near ${shopName}! Tap to collect a stamp.`,
    });

    if (result.length >= 10) break;
  }

  return result;
}

export interface StoreMember {
  id: string;
  merchant_id: string;
  location_id: string | null;
  user_id: string | null;
  email: string;
  role: StoreMemberRole;
  status: StoreMemberStatus;
  created_at: string;
}

export const MULTI_STORE_ADDON_PRICING = {
  extraStoreMonthlyPaise: 19900, // ₹199 / mo per extra store
  extraStoreYearlyPaise: 199900, // ₹1,999 / yr per extra store
  bundle5MonthlyPaise: 99900, // ₹999 / mo for up to 5 stores
  bundle5YearlyPaise: 999900, // ₹9,999 / yr for up to 5 stores
} as const;

export function generateStoreCode(seed?: string): string {
  const randomDigits = Math.floor(1000 + Math.random() * 9000);
  if (seed) {
    let hash = 0;
    for (let i = 0; i < seed.length; i += 1) {
      hash = (hash * 31 + seed.charCodeAt(i)) % 9000;
    }
    return `NV-${1000 + hash}`;
  }
  return `NV-${randomDigits}`;
}

export function parseMultiStoreConfig(
  merchantRow: Record<string, unknown> | null | undefined,
  rawUm: Record<string, unknown> | null | undefined
): MerchantMultiStoreConfig {
  const um = rawUm ?? {};
  const umCfg = (um.multi_store_config as Record<string, unknown> | undefined) ?? {};

  const sqlEnabled =
    typeof merchantRow?.is_multi_store_enabled === "boolean"
      ? merchantRow.is_multi_store_enabled
      : false;
  const umEnabled =
    typeof umCfg.isMultiStoreEnabled === "boolean"
      ? umCfg.isMultiStoreEnabled
      : false;

  const sqlMax =
    typeof merchantRow?.max_locations === "number"
      ? merchantRow.max_locations
      : 1;
  const umMax =
    typeof umCfg.maxLocations === "number" ? umCfg.maxLocations : 1;

  const sqlExtra =
    typeof merchantRow?.extra_locations_count === "number"
      ? merchantRow.extra_locations_count
      : 0;
  const umExtra =
    typeof umCfg.extraLocationsCount === "number"
      ? umCfg.extraLocationsCount
      : 0;

  return {
    isMultiStoreEnabled: sqlEnabled || umEnabled,
    maxLocations: Math.max(1, sqlMax, umMax),
    extraLocationsCount: Math.max(0, sqlExtra, umExtra),
  };
}

export async function getLocationsForMerchant(
  merchantId: string,
  fallbackUm?: Record<string, unknown> | null,
  merchantAddress?: string,
  merchantReviewUrl?: string,
  merchantKioskPin?: string
): Promise<StoreLocation[]> {
  if (!isSupabaseConfigured() || !merchantId) return [];

  const dbClient = isSupabaseAdminConfigured()
    ? createAdminClient()
    : await createSafeClient();

  let um = fallbackUm ?? null;
  if (!um && isSupabaseAdminConfigured()) {
    try {
      const { data: userRes } =
        await createAdminClient().auth.admin.getUserById(merchantId);
      um = (userRes?.user?.user_metadata as Record<string, unknown> | undefined) ?? null;
    } catch {
      um = null;
    }
  }
  const geofenceMap = getGeofenceMetaMap(um);

  if (dbClient) {
    const { data, error } = await dbClient
      .from("locations")
      .select("*")
      .eq("merchant_id", merchantId)
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: true });

    if (!error && Array.isArray(data)) {
      if (data.length > 0) {
        return (data as StoreLocation[]).map((loc) => {
          const metaEntry = geofenceMap[loc.id];
          if (!metaEntry) return loc;
          return {
            ...loc,
            latitude: loc.latitude ?? metaEntry.latitude,
            longitude: loc.longitude ?? metaEntry.longitude,
            geofence_message:
              loc.geofence_message ?? metaEntry.geofence_message,
          };
        });
      }

      // Auto-create default "Main Store" location row for existing single-store merchants
      const defaultRow = {
        merchant_id: merchantId,
        store_code: generateStoreCode(merchantId),
        name: "Main Store",
        address: merchantAddress || null,
        google_review_url: merchantReviewUrl || null,
        kiosk_pin: merchantKioskPin || null,
        is_default: true,
      };
      const { data: inserted, error: insertErr } = await dbClient
        .from("locations")
        .insert(defaultRow)
        .select("*")
        .single<StoreLocation>();

      if (!insertErr && inserted) {
        return [inserted];
      }
    }
  }

  const rawList = Array.isArray(um?.locations_list)
    ? (um.locations_list as StoreLocation[])
    : [];

  if (rawList.length > 0) {
    return rawList;
  }

  const synthesizedDefault: StoreLocation = {
    id: `default-${merchantId}`,
    merchant_id: merchantId,
    store_code: generateStoreCode(merchantId),
    name: "Main Store",
    address: merchantAddress || null,
    google_review_url: merchantReviewUrl || null,
    kiosk_pin: merchantKioskPin || null,
    is_default: true,
    created_at: new Date().toISOString(),
  };

  if (isSupabaseAdminConfigured() && um) {
    try {
      await createAdminClient().auth.admin.updateUserById(merchantId, {
        user_metadata: {
          ...um,
          locations_list: [synthesizedDefault],
        },
      });
    } catch {
      // Ignore fallback persist error
    }
  }

  return [synthesizedDefault];
}

export async function getLocationByStoreCode(storeCode: string): Promise<{
  location: StoreLocation;
  merchantId: string;
} | null> {
  const cleanCode = storeCode.trim().toUpperCase();
  if (!cleanCode || !isSupabaseConfigured()) return null;

  const dbClient = isSupabaseAdminConfigured()
    ? createAdminClient()
    : await createSafeClient();

  if (dbClient) {
    const { data, error } = await dbClient
      .from("locations")
      .select("*")
      .ilike("store_code", cleanCode)
      .maybeSingle<StoreLocation>();

    if (!error && data) {
      return { location: data, merchantId: data.merchant_id };
    }
  }

  // Fallback scan through auth users metadata if SQL table hasn't been created yet
  if (isSupabaseAdminConfigured()) {
    try {
      const admin = createAdminClient();
      const { data: listRes } = await admin.auth.admin.listUsers({
        page: 1,
        perPage: 200,
      });
      for (const u of listRes?.users ?? []) {
        const um = (u.user_metadata ?? {}) as Record<string, unknown>;
        const locs = Array.isArray(um.locations_list)
          ? (um.locations_list as StoreLocation[])
          : [];
        const found = locs.find(
          (l) => l.store_code?.toUpperCase() === cleanCode
        );
        if (found) {
          return { location: found, merchantId: u.id };
        }
      }
    } catch {
      // Ignore scan failure
    }
  }

  return null;
}

export async function getStoreMembersForMerchant(
  merchantId: string,
  fallbackUm?: Record<string, unknown> | null
): Promise<StoreMember[]> {
  if (!isSupabaseConfigured() || !merchantId) return [];

  const dbClient = isSupabaseAdminConfigured()
    ? createAdminClient()
    : await createSafeClient();

  if (dbClient) {
    const { data, error } = await dbClient
      .from("store_members")
      .select("*")
      .eq("merchant_id", merchantId)
      .order("created_at", { ascending: true });

    if (!error && Array.isArray(data)) {
      return data as StoreMember[];
    }
  }

  const um = fallbackUm ?? {};
  return Array.isArray(um.store_members_list)
    ? (um.store_members_list as StoreMember[])
    : [];
}

export async function resolveUserMerchantMembership(
  userId: string,
  userEmail: string
): Promise<{
  merchantId: string;
  role: StoreMemberRole;
  assignedLocationId: string | null;
} | null> {
  if (!isSupabaseConfigured() || !userId) return null;

  const dbClient = isSupabaseAdminConfigured()
    ? createAdminClient()
    : await createSafeClient();

  if (!dbClient) return null;

  // 1. Check if this user is the direct merchant owner
  const { data: ownedMerchant } = await dbClient
    .from("merchants")
    .select("id")
    .eq("id", userId)
    .maybeSingle();

  if (ownedMerchant) {
    return {
      merchantId: ownedMerchant.id,
      role: "owner",
      assignedLocationId: null,
    };
  }

  // 2. Check store_members table by user_id or email
  const cleanEmail = userEmail.trim().toLowerCase();
  const { data: byUserId, error: tableErr } = await dbClient
    .from("store_members")
    .select("*")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle<StoreMember>();

  if (!tableErr && byUserId) {
    if (byUserId.status !== "active" || byUserId.user_id !== userId) {
      await dbClient
        .from("store_members")
        .update({ user_id: userId, status: "active" })
        .eq("id", byUserId.id);
    }
    return {
      merchantId: byUserId.merchant_id,
      role: byUserId.role,
      assignedLocationId: byUserId.location_id,
    };
  }

  if (!tableErr && cleanEmail) {
    const { data: byEmail } = await dbClient
      .from("store_members")
      .select("*")
      .ilike("email", cleanEmail)
      .limit(1)
      .maybeSingle<StoreMember>();

    if (byEmail) {
      // Activate invited staff member on sign-in (and any other invited rows for this email)
      if (byEmail.status !== "active" || byEmail.user_id !== userId) {
        await dbClient
          .from("store_members")
          .update({ user_id: userId, status: "active" })
          .ilike("email", cleanEmail);
      }
      return {
        merchantId: byEmail.merchant_id,
        role: byEmail.role,
        assignedLocationId: byEmail.location_id,
      };
    }
  }

  // 3. Metadata fallback if store_members SQL table hasn't been created yet
  if (isSupabaseAdminConfigured() && cleanEmail) {
    try {
      const admin = createAdminClient();
      const { data: listRes } = await admin.auth.admin.listUsers({
        page: 1,
        perPage: 200,
      });
      for (const ownerUser of listRes?.users ?? []) {
        const um = (ownerUser.user_metadata ?? {}) as Record<string, unknown>;
        const members = Array.isArray(um.store_members_list)
          ? (um.store_members_list as StoreMember[])
          : [];
        const match = members.find(
          (m) =>
            m.user_id === userId ||
            m.email.trim().toLowerCase() === cleanEmail
        );
        if (match) {
          if (match.status !== "active" || match.user_id !== userId) {
            const updatedMembers = members.map((m) =>
              m.id === match.id
                ? { ...m, user_id: userId, status: "active" as const }
                : m
            );
            await admin.auth.admin.updateUserById(ownerUser.id, {
              user_metadata: {
                ...um,
                store_members_list: updatedMembers,
              },
            });
          }
          return {
            merchantId: ownerUser.id,
            role: match.role,
            assignedLocationId: match.location_id,
          };
        }
      }
    } catch {
      // Ignore fallback error
    }
  }

  return null;
}

export async function createLocationForMerchant(
  merchantId: string,
  input: {
    name: string;
    address?: string;
    googleReviewUrl?: string;
    kioskPin?: string;
    latitude?: unknown;
    longitude?: unknown;
    geofenceMessage?: unknown;
  },
  maxLocations: number
): Promise<{ location?: StoreLocation; error?: string; status?: number }> {
  const name = input.name.trim();
  if (!name) {
    return { error: "Branch name is required.", status: 400 };
  }

  const cleanPin = (input.kioskPin ?? "").replace(/\D/g, "").slice(0, 4);
  if (input.kioskPin && cleanPin.length !== 4) {
    return { error: "Branch Kiosk PIN must be 4 digits.", status: 400 };
  }

  const parsedGeo = parseGeofenceCoords({
    latitude: input.latitude,
    longitude: input.longitude,
    geofenceMessage: input.geofenceMessage,
  });
  if (parsedGeo.error) {
    return { error: parsedGeo.error, status: 400 };
  }

  const dbClient = isSupabaseAdminConfigured()
    ? createAdminClient()
    : await createSafeClient();

  if (!dbClient) {
    return { error: "Database unavailable.", status: 500 };
  }

  const currentLocations = await getLocationsForMerchant(merchantId);
  if (currentLocations.length >= maxLocations) {
    return {
      error: `Store slot limit reached (${currentLocations.length}/${maxLocations}). Buy another store slot (+₹199/mo) to add more branches.`,
      status: 403,
    };
  }

  const newLocation: StoreLocation = {
    id: randomUUID(),
    merchant_id: merchantId,
    store_code: generateStoreCode(),
    name,
    address: input.address?.trim() || null,
    google_review_url: input.googleReviewUrl?.trim() || null,
    kiosk_pin: cleanPin.length === 4 ? cleanPin : null,
    latitude: parsedGeo.latitude,
    longitude: parsedGeo.longitude,
    geofence_message: parsedGeo.geofenceMessage,
    is_default: currentLocations.length === 0,
    created_at: new Date().toISOString(),
  };

  let { data: inserted, error: insertErr } = await dbClient
    .from("locations")
    .insert({
      id: newLocation.id,
      merchant_id: merchantId,
      store_code: newLocation.store_code,
      name: newLocation.name,
      address: newLocation.address,
      google_review_url: newLocation.google_review_url,
      kiosk_pin: newLocation.kiosk_pin,
      latitude: newLocation.latitude,
      longitude: newLocation.longitude,
      geofence_message: newLocation.geofence_message,
      is_default: newLocation.is_default,
    })
    .select("*")
    .single<StoreLocation>();

  let usedGeofenceMetaFallback = false;
  if (insertErr && isMissingGeofenceColumnError(insertErr)) {
    usedGeofenceMetaFallback = true;
    const retryRes = await dbClient
      .from("locations")
      .insert({
        id: newLocation.id,
        merchant_id: merchantId,
        store_code: newLocation.store_code,
        name: newLocation.name,
        address: newLocation.address,
        google_review_url: newLocation.google_review_url,
        kiosk_pin: newLocation.kiosk_pin,
        is_default: newLocation.is_default,
      })
      .select("*")
      .single<StoreLocation>();
    inserted = retryRes.data;
    insertErr = retryRes.error;
  }

  if (!insertErr && inserted) {
    if (
      usedGeofenceMetaFallback &&
      isSupabaseAdminConfigured() &&
      (newLocation.latitude != null ||
        newLocation.longitude != null ||
        newLocation.geofence_message)
    ) {
      try {
        const admin = createAdminClient();
        const { data: userRes } = await admin.auth.admin.getUserById(merchantId);
        const um =
          (userRes?.user?.user_metadata as Record<string, unknown> | undefined) ??
          {};
        const existingGeoMap = getGeofenceMetaMap(um);
        await admin.auth.admin.updateUserById(merchantId, {
          user_metadata: {
            ...um,
            location_geofence_map: {
              ...existingGeoMap,
              [inserted.id]: {
                latitude: newLocation.latitude ?? null,
                longitude: newLocation.longitude ?? null,
                geofence_message: newLocation.geofence_message ?? null,
              },
            },
          },
        });
      } catch {
        // Non-fatal fallback
      }
    }
    await createBranchProgramForLocation(merchantId, inserted.id);
    return {
      location: {
        ...inserted,
        latitude: inserted.latitude ?? newLocation.latitude ?? null,
        longitude: inserted.longitude ?? newLocation.longitude ?? null,
        geofence_message:
          inserted.geofence_message ?? newLocation.geofence_message ?? null,
      },
      status: 201,
    };
  }

  // Fallback to user_metadata.locations_list if SQL table doesn't exist yet
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminClient();
    const { data: userRes } = await admin.auth.admin.getUserById(merchantId);
    const um =
      (userRes?.user?.user_metadata as Record<string, unknown> | undefined) ??
      {};
    const nextList = [...currentLocations, newLocation];
    await admin.auth.admin.updateUserById(merchantId, {
      user_metadata: {
        ...um,
        locations_list: nextList,
      },
    });
    await createBranchProgramForLocation(merchantId, newLocation.id);
    return { location: newLocation, status: 201 };
  }

  return {
    error: insertErr?.message || "Could not create branch location.",
    status: 500,
  };
}

export function isMissingLocationColumnError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  const code = (err.code ?? "").toUpperCase();
  const msg = (err.message ?? "").toLowerCase();
  return (
    code === "42703" ||
    code === "PGRST204" ||
    (msg.includes("location_id") &&
      (msg.includes("does not exist") || msg.includes("could not find")))
  );
}

export function parseLocationMappingMetadata(
  rawUm: Record<string, unknown> | null | undefined
): {
  locationProgramMap: Record<string, string>;
  passLocationMap: Record<string, string>;
} {
  const um = rawUm ?? {};
  const rawProgMap = um.location_program_map;
  const rawPassMap = um.pass_location_map;

  const locationProgramMap: Record<string, string> = {};
  if (rawProgMap && typeof rawProgMap === "object") {
    for (const [k, v] of Object.entries(rawProgMap)) {
      if (typeof v === "string" && v.trim()) {
        locationProgramMap[k] = v.trim();
      }
    }
  }

  const passLocationMap: Record<string, string> = {};
  if (rawPassMap && typeof rawPassMap === "object") {
    for (const [k, v] of Object.entries(rawPassMap)) {
      if (typeof v === "string" && v.trim()) {
        passLocationMap[k] = v.trim();
      }
    }
  }

  return { locationProgramMap, passLocationMap };
}

export function resolveProgramLocationId(
  program: Pick<LoyaltyProgram, "id" | "location_id">,
  locationProgramMap: Record<string, string>,
  defaultLocationId: string | null
): string | null {
  return (
    program.location_id ||
    locationProgramMap[program.id] ||
    defaultLocationId ||
    null
  );
}

export function resolvePassLocationId(
  pass: Pick<CustomerPass, "id" | "location_id">,
  programLocationId: string | null,
  passLocationMap: Record<string, string>
): string | null {
  return pass.location_id || passLocationMap[pass.id] || programLocationId || null;
}

export async function createBranchProgramForLocation(
  merchantId: string,
  locationId: string,
  template?: { stampsRequired?: number; rewardTitle?: string }
): Promise<LoyaltyProgram | null> {
  if (!isSupabaseConfigured() || !merchantId || !locationId) return null;

  const dbClient = isSupabaseAdminConfigured()
    ? createAdminClient()
    : await createSafeClient();
  if (!dbClient) return null;

  // Check if a program already exists for this location
  const { data: existingForLoc, error: existingErr } = await dbClient
    .from("loyalty_programs")
    .select("*")
    .eq("merchant_id", merchantId)
    .eq("location_id", locationId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<LoyaltyProgram>();

  if (!existingErr && existingForLoc) {
    return existingForLoc;
  }

  let stampsRequired = template?.stampsRequired ?? 8;
  let rewardTitle = template?.rewardTitle?.trim() || "Free Coffee";

  if (!template?.rewardTitle) {
    const { data: defaultProg } = await dbClient
      .from("loyalty_programs")
      .select("stamps_required, reward_title")
      .eq("merchant_id", merchantId)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle<{ stamps_required: number; reward_title: string }>();

    if (defaultProg) {
      stampsRequired = defaultProg.stamps_required ?? 8;
      rewardTitle = defaultProg.reward_title || "Free Coffee";
    }
  }

  // Try inserting with location_id SQL column first
  const { data: insertedWithCol, error: insertColErr } = await dbClient
    .from("loyalty_programs")
    .insert({
      merchant_id: merchantId,
      location_id: locationId,
      stamps_required: stampsRequired,
      reward_title: rewardTitle,
    })
    .select("*")
    .single<LoyaltyProgram>();

  if (!insertColErr && insertedWithCol) {
    return insertedWithCol;
  }

  // Fallback if SQL migration for loyalty_programs.location_id hasn't been run yet
  if (isMissingLocationColumnError(insertColErr)) {
    const { data: insertedPlain, error: plainErr } = await dbClient
      .from("loyalty_programs")
      .insert({
        merchant_id: merchantId,
        stamps_required: stampsRequired,
        reward_title: rewardTitle,
      })
      .select("*")
      .single<LoyaltyProgram>();

    if (!plainErr && insertedPlain) {
      if (isSupabaseAdminConfigured()) {
        try {
          const admin = createAdminClient();
          const { data: ownerRes } = await admin.auth.admin.getUserById(merchantId);
          const um =
            (ownerRes?.user?.user_metadata as Record<string, unknown> | undefined) ??
            {};
          const { locationProgramMap } = parseLocationMappingMetadata(um);
          await admin.auth.admin.updateUserById(merchantId, {
            user_metadata: {
              ...um,
              location_program_map: {
                ...locationProgramMap,
                [insertedPlain.id]: locationId,
              },
            },
          });
        } catch {
          // Non-fatal fallback persist error
        }
      }
      return { ...insertedPlain, location_id: locationId };
    }
  }

  return null;
}

export interface BranchMiniStats {
  memberCount: number;
  stampCount: number;
}

export function computeBranchMiniStats(
  locations: StoreLocation[],
  programs: LoyaltyProgram[],
  passes: CustomerPass[],
  passRedemptions: Record<string, number>,
  locationProgramMap: Record<string, string>,
  passLocationMap: Record<string, string>
): Record<string, BranchMiniStats> {
  const defaultLocId =
    locations.find((l) => l.is_default)?.id ?? locations[0]?.id ?? null;

  const programById = new Map<string, LoyaltyProgram>();
  for (const p of programs) {
    programById.set(p.id, p);
  }

  const stats: Record<string, BranchMiniStats> = {};
  for (const loc of locations) {
    stats[loc.id] = { memberCount: 0, stampCount: 0 };
  }

  for (const pass of passes) {
    const prog = programById.get(pass.program_id);
    const progLocId = prog
      ? resolveProgramLocationId(prog, locationProgramMap, defaultLocId)
      : defaultLocId;
    const locId = resolvePassLocationId(pass, progLocId, passLocationMap);
    if (!locId || !stats[locId]) continue;

    const redeemed = passRedemptions[pass.id] ?? 0;
    const required = prog?.stamps_required ?? 8;
    stats[locId].memberCount += 1;
    stats[locId].stampCount += (pass.current_stamps || 0) + redeemed * required;
  }

  return stats;
}
