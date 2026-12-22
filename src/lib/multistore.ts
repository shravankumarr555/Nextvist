import { randomUUID } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { createSafeClient } from "@/lib/supabase/server";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";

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
  is_default: boolean;
  created_at: string;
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

  if (dbClient) {
    const { data, error } = await dbClient
      .from("locations")
      .select("*")
      .eq("merchant_id", merchantId)
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: true });

    if (!error && Array.isArray(data)) {
      if (data.length > 0) {
        return data as StoreLocation[];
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

  // Fallback to user_metadata.locations_list if SQL table doesn't exist yet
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
    is_default: currentLocations.length === 0,
    created_at: new Date().toISOString(),
  };

  const { data: inserted, error: insertErr } = await dbClient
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

  if (!insertErr && inserted) {
    return { location: inserted, status: 201 };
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
    return { location: newLocation, status: 201 };
  }

  return {
    error: insertErr?.message || "Could not create branch location.",
    status: 500,
  };
}
