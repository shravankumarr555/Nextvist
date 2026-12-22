import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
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

const INVITE_REDIRECT_URL = "https://nextvisit.co.in/reset-password";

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

function readCloudflareEnvString(key: string): string {
  try {
    const cf = getCloudflareContext();
    const envObj = cf?.env as Record<string, unknown> | undefined;
    const raw = envObj?.[key];
    if (typeof raw === "string" && raw.trim()) {
      return raw.trim().replace(/^['"]|['"]$/g, "").trim();
    }
  } catch {
    // Outside Cloudflare Workers runtime (e.g. local next dev without wrangler proxy)
  }
  return "";
}

function isPlaceholderValue(value: string): boolean {
  const lower = value.trim().toLowerCase();
  return (
    !lower ||
    lower.includes("paste_your_") ||
    lower.includes("your_supabase_") ||
    lower.includes("your-project-ref")
  );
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

    // Read SUPABASE_SERVICE_ROLE_KEY directly from Cloudflare Workers env
    // (getCloudflareContext().env) or process.env — never the anon/publishable key.
    const {
      url: envUrl,
      publishableKey,
      anonKey,
      secretKey: fallbackSecretKey,
    } = getSupabaseEnv();

    const cfUrl = readCloudflareEnvString("NEXT_PUBLIC_SUPABASE_URL");
    const supabaseUrl = cfUrl || envUrl;

    const cfServiceRoleKey = readCloudflareEnvString("SUPABASE_SERVICE_ROLE_KEY");
    const processServiceRoleKey = getRuntimeEnvVar(
      "SUPABASE_SERVICE_ROLE_KEY",
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );
    const cfSecretKey = readCloudflareEnvString("SUPABASE_SECRET_KEY");

    const candidateServiceKey =
      cfServiceRoleKey ||
      processServiceRoleKey ||
      cfSecretKey ||
      fallbackSecretKey;

    const keySource = cfServiceRoleKey
      ? "cloudflare.env.SUPABASE_SERVICE_ROLE_KEY"
      : processServiceRoleKey
      ? "process.env.SUPABASE_SERVICE_ROLE_KEY"
      : cfSecretKey
      ? "cloudflare.env.SUPABASE_SECRET_KEY"
      : fallbackSecretKey
      ? "SUPABASE_SECRET_KEY"
      : "missing";

    const isPublicAnonKey =
      Boolean(candidateServiceKey) &&
      (candidateServiceKey === publishableKey ||
        candidateServiceKey === anonKey);

    if (
      !supabaseUrl ||
      isPlaceholderValue(candidateServiceKey) ||
      isPublicAnonKey
    ) {
      const errorMsg = isPublicAnonKey
        ? "Server admin key matches the public anon/publishable key. Set SUPABASE_SERVICE_ROLE_KEY in Cloudflare Workers secrets."
        : "SUPABASE_SERVICE_ROLE_KEY is missing or not configured in Cloudflare Workers / process.env. Cannot call inviteUserByEmail.";

      console.error("[POST /api/team] Admin key error:", {
        keySource,
        hasUrl: Boolean(supabaseUrl),
        isPublicAnonKey,
      });

      return NextResponse.json(
        {
          ok: false,
          authError: errorMsg,
          userId: null,
          error: errorMsg,
          inviteStatus: 500,
          inviteCode: "missing_service_role_key",
          keySource,
        },
        { status: 500 }
      );
    }

    const merchantId = membership?.merchantId ?? user.id;
    const supabaseAdmin = createSupabaseAdminClient(
      supabaseUrl,
      candidateServiceKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    const { data: merchantRow, error: merchantReadErr } = await supabaseAdmin
      .from("merchants")
      .select("*")
      .eq("id", merchantId)
      .maybeSingle();

    if (merchantReadErr) {
      console.error("[POST /api/team] merchants lookup error:", merchantReadErr);
      if (/jwt|api key|unauthorized|invalid/i.test(merchantReadErr.message)) {
        return NextResponse.json(
          {
            ok: false,
            authError: merchantReadErr.message,
            userId: null,
            error: merchantReadErr.message,
            inviteStatus: 401,
            keySource,
          },
          { status: 401 }
        );
      }
    }

    const multiStore = parseMultiStoreConfig(
      merchantRow as Record<string, unknown> | null,
      user.user_metadata as Record<string, unknown> | null
    );

    if (!multiStore.isMultiStoreEnabled) {
      const upgradeMsg = "Upgrade to Multi-Store & Team Access to invite staff.";
      return NextResponse.json(
        {
          ok: false,
          authError: upgradeMsg,
          userId: null,
          error: upgradeMsg,
        },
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
        {
          ok: false,
          authError: "Enter a valid staff email address.",
          userId: null,
          error: "Enter a valid staff email address.",
        },
        { status: 400 }
      );
    }

    if (user.email && email === user.email.toLowerCase()) {
      return NextResponse.json(
        {
          ok: false,
          authError: "You are already the shop owner.",
          userId: null,
          error: "You are already the shop owner.",
        },
        { status: 400 }
      );
    }

    // Explicitly call Supabase Auth inviteUserByEmail so Resend Custom SMTP sends the invite
    const { data, error } = await supabaseAdmin.auth.admin.inviteUserByEmail(
      email,
      { redirectTo: INVITE_REDIRECT_URL }
    );

    let alreadyRegistered = false;
    let invitedUserId: string | null = data?.user?.id ?? null;
    let inviteStatus = 200;
    let inviteCode: string | null = null;
    const inviteAuthError: string | null = error?.message ?? null;

    if (error) {
      inviteStatus =
        typeof error.status === "number" &&
        error.status >= 400 &&
        error.status < 600
          ? error.status
          : 500;
      inviteCode = error.code ?? null;

      console.error("[POST /api/team] inviteUserByEmail failed:", {
        email,
        keySource,
        status: inviteStatus,
        code: inviteCode,
        authError: inviteAuthError,
      });

      if (isAlreadyRegisteredAuthError(error)) {
        alreadyRegistered = true;
        const existingAuthUser = await findAuthUserByEmail(supabaseAdmin, email);
        if (existingAuthUser?.id) {
          invitedUserId = existingAuthUser.id;
        }
      } else {
        return NextResponse.json(
          {
            ok: false,
            authError: inviteAuthError,
            userId: null,
            error:
              inviteAuthError || "Failed to send invite email via Supabase Auth.",
            inviteStatus,
            inviteCode,
            keySource,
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
      ? `Invite skipped (${inviteAuthError ?? "user already exists"}) — branch access saved in store_members; they can sign in at /login.`
      : `Invite email sent to ${email} via Supabase Auth (userId: ${invitedUserId ?? "created"}).`;

    const responseStatus = alreadyRegistered ? inviteStatus : 201;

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
          ok: !error,
          authError: inviteAuthError,
          userId: data?.user?.id ?? invitedUserId ?? null,
          inviteSent: !error,
          alreadyRegistered,
          authUserExists: alreadyRegistered,
          inviteStatus,
          inviteCode,
          error: inviteAuthError ?? undefined,
          keySource,
          message: successMessage,
          member: inserted,
        },
        { status: responseStatus }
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
          ok: !error,
          authError: inviteAuthError,
          userId: data?.user?.id ?? invitedUserId ?? null,
          inviteSent: !error,
          alreadyRegistered,
          authUserExists: alreadyRegistered,
          inviteStatus,
          inviteCode,
          error: inviteAuthError ?? undefined,
          keySource,
          message: successMessage,
          member: fallbackMember,
        },
        { status: responseStatus }
      );
    }

    console.error("[POST /api/team] store_members upsert failed:", insertErr);
    return NextResponse.json(
      {
        ok: false,
        authError: insertErr?.message || "Could not save invited team member.",
        userId: data?.user?.id ?? null,
        error: insertErr?.message || "Could not save invited team member.",
      },
      { status: 500 }
    );
  } catch (err) {
    console.error("[POST /api/team] unexpected error:", err);
    const errMsg = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json(
      { ok: false, authError: errMsg, userId: null, error: errMsg },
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
