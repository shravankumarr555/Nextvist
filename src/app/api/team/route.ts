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

const INVITE_REDIRECT_URL = "https://nextvisit.co.in/login";

function isAlreadyRegisteredAuthError(err: {
  message?: string;
  code?: string;
} | null): boolean {
  if (!err) return false;
  const code = (err.code ?? "").toLowerCase();
  const msg = (err.message ?? "").toLowerCase();
  return (
    code === "email_exists" ||
    code === "user_already_exists" ||
    msg.includes("already been registered") ||
    msg.includes("already registered") ||
    msg.includes("already exists") ||
    msg.includes("user already")
  );
}

async function findAuthUserIdByEmail(
  supabaseAdmin: ReturnType<typeof createAdminClient>,
  email: string
): Promise<string | null> {
  const target = email.trim().toLowerCase();
  try {
    for (let page = 1; page <= 10; page += 1) {
      const { data: usersPage, error } =
        await supabaseAdmin.auth.admin.listUsers({
          page,
          perPage: 200,
        });
      if (error || !usersPage?.users?.length) break;
      const found = usersPage.users.find(
        (u) => u.email?.toLowerCase() === target
      );
      if (found) return found.id;
      if (usersPage.users.length < 200) break;
    }
  } catch (err) {
    console.error("[POST /api/team] listUsers lookup error:", err);
  }
  return null;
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

    if (!isSupabaseAdminConfigured()) {
      console.error(
        "[POST /api/team] SUPABASE_SERVICE_ROLE_KEY / SUPABASE_SECRET_KEY is not configured."
      );
      return NextResponse.json(
        {
          error:
            "SUPABASE_SERVICE_ROLE_KEY is not configured on the server — cannot send invite email.",
        },
        { status: 500 }
      );
    }

    const merchantId = membership?.merchantId ?? user.id;
    const supabaseAdmin = createAdminClient();

    const { data: merchantRow } = await supabaseAdmin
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

    // Trigger Supabase Auth invite email via configured Custom SMTP (Resend)
    const { data: inviteData, error: inviteError } =
      await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
        redirectTo: INVITE_REDIRECT_URL,
      });

    let alreadyRegistered = false;
    let invitedUserId: string | null = inviteData?.user?.id ?? null;

    if (inviteError) {
      if (isAlreadyRegisteredAuthError(inviteError)) {
        alreadyRegistered = true;
        invitedUserId = await findAuthUserIdByEmail(supabaseAdmin, email);
      } else {
        console.error("[POST /api/team] inviteUserByEmail failed:", {
          email,
          code: inviteError.code,
          status: inviteError.status,
          message: inviteError.message,
        });
        const statusCode =
          typeof inviteError.status === "number" &&
          inviteError.status >= 400 &&
          inviteError.status < 600
            ? inviteError.status
            : 500;
        return NextResponse.json(
          {
            error:
              inviteError.message ||
              "Failed to send invite email via Supabase Auth.",
          },
          { status: statusCode }
        );
      }
    }

    // Preserve 'active' if this member row already accepted earlier; otherwise 'invited'
    const { data: existingRow } = await supabaseAdmin
      .from("store_members")
      .select("status, user_id")
      .eq("merchant_id", merchantId)
      .ilike("email", email)
      .maybeSingle<{ status: StoreMember["status"]; user_id: string | null }>();

    const nextStatus: StoreMember["status"] =
      existingRow?.status === "active" ? "active" : "invited";
    const nextUserId = existingRow?.user_id ?? invitedUserId;

    const newMember: StoreMember = {
      id: randomUUID(),
      merchant_id: merchantId,
      location_id: locationId,
      user_id: nextUserId,
      email,
      role,
      status: nextStatus,
      created_at: new Date().toISOString(),
    };

    const successMessage = alreadyRegistered
      ? "User already has a NextVisit account — they can sign in at /login to access this branch."
      : `Invite email sent to ${email}. They can accept it from their inbox or sign in at /login.`;

    const { data: inserted, error: insertErr } = await supabaseAdmin
      .from("store_members")
      .upsert(
        {
          merchant_id: merchantId,
          location_id: locationId,
          user_id: nextUserId,
          email,
          role,
          status: nextStatus,
        },
        { onConflict: "merchant_id,email" }
      )
      .select("*")
      .maybeSingle<StoreMember>();

    if (!insertErr && inserted) {
      return NextResponse.json(
        {
          ok: true,
          alreadyRegistered,
          message: successMessage,
          member: inserted,
        },
        { status: 201 }
      );
    }

    // Metadata fallback only if store_members SQL table hasn't been created yet
    const isMissingTable =
      insertErr?.code === "42P01" ||
      insertErr?.message?.toLowerCase().includes("does not exist") ||
      insertErr?.message?.toLowerCase().includes("could not find the table");

    if (isMissingTable) {
      const um = (user.user_metadata ?? {}) as Record<string, unknown>;
      const existing = Array.isArray(um.store_members_list)
        ? (um.store_members_list as StoreMember[])
        : [];
      const prevMember = existing.find((m) => m.email.toLowerCase() === email);
      const fallbackMember: StoreMember = prevMember
        ? {
            ...prevMember,
            location_id: locationId,
            role,
            user_id: prevMember.user_id ?? nextUserId,
          }
        : newMember;
      const nextList = [
        ...existing.filter((m) => m.email.toLowerCase() !== email),
        fallbackMember,
      ];
      await supabaseAdmin.auth.admin.updateUserById(merchantId, {
        user_metadata: {
          ...um,
          store_members_list: nextList,
        },
      });
      return NextResponse.json(
        {
          ok: true,
          alreadyRegistered,
          message: successMessage,
          member: fallbackMember,
        },
        { status: 201 }
      );
    }

    console.error("[POST /api/team] store_members upsert failed:", insertErr);
    return NextResponse.json(
      { error: insertErr?.message || "Could not save invited team member." },
      { status: 500 }
    );
  } catch (err) {
    console.error("[POST /api/team] unexpected error:", err);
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
