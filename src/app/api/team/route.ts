import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { createSafeClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import {
  getStoreMembersForMerchant,
  parseMultiStoreConfig,
  resolveUserMerchantMembership,
  type StoreMember,
  type StoreMemberRole,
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

    if (membership && membership.role !== "owner") {
      return NextResponse.json(
        { error: "Only the shop owner can manage team members." },
        { status: 403 }
      );
    }

    const merchantId = membership?.merchantId ?? user.id;
    const members = await getStoreMembersForMerchant(
      merchantId,
      user.user_metadata as Record<string, unknown> | null
    );

    return NextResponse.json({ members });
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
        { error: "Only the shop owner can invite team members." },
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
        { error: "Upgrade to Multi-Store & Team Access to invite staff." },
        { status: 403 }
      );
    }

    const body = (await request.json()) as {
      email?: string;
      role?: StoreMemberRole;
      locationId?: string | null;
    };

    const email = String(body.email ?? "").trim().toLowerCase();
    const role: StoreMemberRole =
      body.role === "manager" ? "manager" : "staff";
    const locationId = body.locationId ? String(body.locationId).trim() : null;

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "Enter a valid staff email address." },
        { status: 400 }
      );
    }

    if (user.email && email === user.email.toLowerCase()) {
      return NextResponse.json(
        { error: "You are already the shop owner." },
        { status: 400 }
      );
    }

    // Check if invited email already has a Supabase Auth account
    let existingUserId: string | null = null;
    if (isSupabaseAdminConfigured()) {
      try {
        const { data: usersPage } =
          await createAdminClient().auth.admin.listUsers({
            page: 1,
            perPage: 200,
          });
        const found = usersPage?.users.find(
          (u) => u.email?.toLowerCase() === email
        );
        if (found) {
          existingUserId = found.id;
        }
      } catch {
        existingUserId = null;
      }
    }

    const newMember: StoreMember = {
      id: randomUUID(),
      merchant_id: merchantId,
      location_id: locationId,
      user_id: existingUserId,
      email,
      role,
      status: existingUserId ? "active" : "invited",
      created_at: new Date().toISOString(),
    };

    const { data: inserted, error: insertErr } = await dbClient
      .from("store_members")
      .upsert(
        {
          merchant_id: merchantId,
          location_id: locationId,
          user_id: existingUserId,
          email,
          role,
          status: newMember.status,
        },
        { onConflict: "merchant_id,email" }
      )
      .select("*")
      .maybeSingle<StoreMember>();

    if (!insertErr && inserted) {
      return NextResponse.json({ ok: true, member: inserted }, { status: 201 });
    }

    // Metadata fallback if store_members SQL table hasn't been created yet
    if (isSupabaseAdminConfigured()) {
      const admin = createAdminClient();
      const um = (user.user_metadata ?? {}) as Record<string, unknown>;
      const existing = Array.isArray(um.store_members_list)
        ? (um.store_members_list as StoreMember[])
        : [];
      const filtered = existing.filter(
        (m) => m.email.toLowerCase() !== email
      );
      const nextList = [...filtered, newMember];
      await admin.auth.admin.updateUserById(merchantId, {
        user_metadata: {
          ...um,
          store_members_list: nextList,
        },
      });
      return NextResponse.json({ ok: true, member: newMember }, { status: 201 });
    }

    return NextResponse.json(
      { error: insertErr?.message || "Could not invite team member." },
      { status: 500 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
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
        { error: "Only the shop owner can remove team members." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const memberId = searchParams.get("memberId")?.trim() ?? "";
    if (!memberId) {
      return NextResponse.json(
        { error: "memberId is required." },
        { status: 400 }
      );
    }

    const merchantId = membership?.merchantId ?? user.id;
    const dbClient = isSupabaseAdminConfigured() ? createAdminClient() : supabase;

    const { error: deleteErr } = await dbClient
      .from("store_members")
      .delete()
      .eq("id", memberId)
      .eq("merchant_id", merchantId);

    if (!deleteErr) {
      return NextResponse.json({ ok: true });
    }

    if (isSupabaseAdminConfigured()) {
      const admin = createAdminClient();
      const um = (user.user_metadata ?? {}) as Record<string, unknown>;
      const existing = Array.isArray(um.store_members_list)
        ? (um.store_members_list as StoreMember[])
        : [];
      await admin.auth.admin.updateUserById(merchantId, {
        user_metadata: {
          ...um,
          store_members_list: existing.filter((m) => m.id !== memberId),
        },
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: deleteErr.message }, { status: 500 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
