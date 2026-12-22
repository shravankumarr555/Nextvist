import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";
import { createSafeClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getRuntimeEnvVar,
  getSupabaseEnv,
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

interface AuthUserSummary {
  id: string;
  email: string;
  confirmed: boolean;
}

async function findAuthUserByEmail(
  supabaseAdmin: ReturnType<typeof createAdminClient>,
  email: string
): Promise<AuthUserSummary | null> {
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
      if (found) {
        return {
          id: found.id,
          email: found.email ?? target,
          confirmed: Boolean(found.email_confirmed_at || found.confirmed_at),
        };
      }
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

    // Explicitly resolve SUPABASE_SERVICE_ROLE_KEY (Cloudflare env or process.env),
    // falling back to SUPABASE_SECRET_KEY — never NEXT_PUBLIC_SUPABASE_ANON_KEY.
    const {
      url: supabaseUrl,
      publishableKey,
      anonKey,
      secretKey,
      secretKeySource,
    } = getSupabaseEnv();

    const explicitServiceRoleKey = getRuntimeEnvVar(
      "SUPABASE_SERVICE_ROLE_KEY",
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );
    const adminApiKey =
      explicitServiceRoleKey &&
      explicitServiceRoleKey !== publishableKey &&
      explicitServiceRoleKey !== anonKey
        ? explicitServiceRoleKey
        : secretKey;

    if (
      !supabaseUrl ||
      !adminApiKey ||
      adminApiKey === publishableKey ||
      adminApiKey === anonKey ||
      !isSupabaseAdminConfigured()
    ) {
      console.error("[POST /api/team] Missing or invalid admin key:", {
        hasUrl: Boolean(supabaseUrl),
        hasServiceRoleKey: Boolean(explicitServiceRoleKey),
        secretKeySource,
      });
      return NextResponse.json(
        {
          error:
            "SUPABASE_SERVICE_ROLE_KEY is missing or invalid in the server environment (must not be the anon/publishable key). Cannot send invite email.",
          inviteStatus: 500,
          keySource: secretKeySource,
        },
        { status: 500 }
      );
    }

    const merchantId = membership?.merchantId ?? user.id;
    const supabaseAdmin = createSupabaseAdminClient(supabaseUrl, adminApiKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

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

    // Check whether this email already exists in auth.users before calling inviteUserByEmail
    const existingAuthUser = await findAuthUserByEmail(supabaseAdmin, email);

    // Trigger Supabase Auth invite email via configured Custom SMTP (Resend)
    const { data: inviteData, error: inviteError } =
      await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
        redirectTo: INVITE_REDIRECT_URL,
      });

    let alreadyRegistered = Boolean(existingAuthUser?.confirmed);
    const invitedUserId: string | null =
      inviteData?.user?.id ?? existingAuthUser?.id ?? null;
    let inviteStatus = 200;
    let inviteCode: string | null = null;
    let inviteErrorMessage: string | null = null;

    if (inviteError) {
      inviteStatus =
        typeof inviteError.status === "number" &&
        inviteError.status >= 400 &&
        inviteError.status < 600
          ? inviteError.status
          : 500;
      inviteCode = inviteError.code ?? null;
      inviteErrorMessage =
        inviteError.message || "Failed to send invite email via Supabase Auth.";

      console.error("[POST /api/team] inviteUserByEmail failed:", {
        email,
        keySource: secretKeySource,
        authUserExists: Boolean(existingAuthUser),
        authUserConfirmed: Boolean(existingAuthUser?.confirmed),
        status: inviteStatus,
        code: inviteCode,
        message: inviteErrorMessage,
      });

      if (isAlreadyRegisteredAuthError(inviteError)) {
        alreadyRegistered = true;
      } else {
        return NextResponse.json(
          {
            error: inviteErrorMessage,
            inviteStatus,
            inviteCode,
            authUserExists: Boolean(existingAuthUser),
            keySource: secretKeySource,
          },
          { status: inviteStatus }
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
      ? `User already exists in auth.users (${inviteErrorMessage ?? "already registered"}) — Supabase inviteUserByEmail does not send a new email to existing accounts. Branch access saved; they can sign in at /login.`
      : `Invite email sent to ${email} via Supabase Auth.`;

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
          inviteSent: !alreadyRegistered,
          alreadyRegistered,
          authUserExists: Boolean(existingAuthUser || alreadyRegistered),
          inviteStatus,
          inviteCode,
          inviteError: inviteErrorMessage,
          keySource: secretKeySource,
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
          inviteSent: !alreadyRegistered,
          alreadyRegistered,
          authUserExists: Boolean(existingAuthUser || alreadyRegistered),
          inviteStatus,
          inviteCode,
          inviteError: inviteErrorMessage,
          keySource: secretKeySource,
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
