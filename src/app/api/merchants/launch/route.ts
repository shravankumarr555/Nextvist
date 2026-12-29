import { randomBytes, randomUUID } from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/supabase/env";
import { normalizeHex } from "@/lib/colors";
import {
  getLocationsForMerchant,
  isMissingLocationColumnError,
  parseLocationMappingMetadata,
} from "@/lib/multistore";

async function uploadShopLogo(userId: string, file: File): Promise<string | null> {
  if (!file || file.size === 0) return null;

  const storageClient = isSupabaseAdminConfigured()
    ? createAdminClient()
    : await createClient();

  const ext = file.name.split(".").pop()?.toLowerCase() || "png";
  const safeExt = ["png", "jpg", "jpeg", "webp", "svg"].includes(ext)
    ? ext
    : "png";
  const filePath = `${userId}/logo-${Date.now()}.${safeExt}`;

  const arrayBuffer = await file.arrayBuffer();
  const { error: uploadError } = await storageClient.storage
    .from("shop-logos")
    .upload(filePath, Buffer.from(arrayBuffer), {
      contentType: file.type || "image/png",
      upsert: true,
    });

  if (uploadError) {
    throw new Error(`Logo upload failed: ${uploadError.message}`);
  }

  const { data: publicUrlData } = storageClient.storage
    .from("shop-logos")
    .getPublicUrl(filePath);

  return publicUrlData.publicUrl;
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 }
    );
  }

  try {
    const formData = await request.formData();
    const shopName = String(formData.get("shopName") ?? "").trim();
    const brandColor = normalizeHex(String(formData.get("brandColor") ?? "#18181B"));
    const stampsRequiredRaw = Number(formData.get("stampsRequired") ?? 8);
    const stampsRequired = Math.max(
      2,
      Math.min(20, Number.isFinite(stampsRequiredRaw) ? stampsRequiredRaw : 8)
    );
    const rewardTitle = String(formData.get("rewardTitle") ?? "").trim();
    const logoEntry = formData.get("logo");
    const logoFile = logoEntry instanceof File && logoEntry.size > 0 ? logoEntry : null;

    // Optional Step 9 account & onboarding metadata fields
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const password = String(formData.get("password") ?? "");
    const ownerName = String(formData.get("ownerName") ?? "").trim();
    const whatsapp = String(formData.get("whatsapp") ?? "").trim();
    const pinCode = String(formData.get("pinCode") ?? "").trim();
    const category = String(formData.get("category") ?? "").trim();
    const goal = String(formData.get("goal") ?? "").trim();
    const address = String(formData.get("address") ?? "").trim();
    const walkByMessage = String(formData.get("walkByMessage") ?? "").trim();

    if (!shopName) {
      return NextResponse.json(
        { error: "Shop name is required." },
        { status: 400 }
      );
    }

    if (!rewardTitle) {
      return NextResponse.json(
        { error: "Reward title is required." },
        { status: 400 }
      );
    }

    const onboardingMeta = {
      ...(ownerName ? { owner_name: ownerName } : {}),
      ...(whatsapp ? { whatsapp } : {}),
      ...(pinCode ? { pin_code: pinCode } : {}),
      ...(category ? { category } : {}),
      ...(goal ? { goal } : {}),
      ...(address ? { address } : {}),
      ...(walkByMessage ? { walk_by_message: walkByMessage } : {}),
    };

    const supabase = await createClient();
    const {
      data: { user: currentUser },
    } = await supabase.auth.getUser();

    let activeUser = currentUser;

    // If Step 9 email/password provided and not signed in as that email, create/sign in user
    if (email && password && (!activeUser || activeUser.email?.toLowerCase() !== email)) {
      if (password.length < 6) {
        return NextResponse.json(
          { error: "Password must be at least 6 characters." },
          { status: 400 }
        );
      }

      if (isSupabaseAdminConfigured()) {
        const admin = createAdminClient();
        const { data: created, error: createError } =
          await admin.auth.admin.createUser({
            email,
            password,
            email_confirm: true,
            user_metadata: onboardingMeta,
          });

        if (createError) {
          const msg = createError.message.toLowerCase();
          if (msg.includes("already") || msg.includes("registered")) {
            const { data: signInExisting, error: signInExistingErr } =
              await supabase.auth.signInWithPassword({ email, password });

            if (signInExistingErr || !signInExisting.user) {
              return NextResponse.json(
                {
                  error:
                    "An account with this email already exists. Enter its password or log in first.",
                },
                { status: 409 }
              );
            }
            activeUser = signInExisting.user;
          } else {
            return NextResponse.json(
              { error: createError.message },
              { status: 400 }
            );
          }
        } else if (created.user) {
          const { data: signInData, error: signInError } =
            await supabase.auth.signInWithPassword({ email, password });

          if (signInError || !signInData.user) {
            return NextResponse.json(
              {
                error:
                  signInError?.message ||
                  "Account created, but session sign-in failed.",
              },
              { status: 500 }
            );
          }
          activeUser = signInData.user;
        }
      } else {
        const { data: signUpData, error: signUpErr } = await supabase.auth.signUp({
          email,
          password,
          options: { data: onboardingMeta },
        });
        if (signUpErr) {
          return NextResponse.json({ error: signUpErr.message }, { status: 400 });
        }
        activeUser = signUpData.user;
      }
    }

    // Fallback: instant pre-confirmed merchant session if unauthenticated and no email provided
    if (!activeUser) {
      if (!isSupabaseAdminConfigured()) {
        return NextResponse.json(
          { error: "Please log in to launch your card." },
          { status: 401 }
        );
      }

      const admin = createAdminClient();
      const guestEmail = `merchant-${randomUUID().slice(0, 8)}@instant.nextvisit.app`;
      const guestPassword = randomBytes(18).toString("base64url");

      const { data: created, error: createUserError } =
        await admin.auth.admin.createUser({
          email: guestEmail,
          password: guestPassword,
          email_confirm: true,
          user_metadata: onboardingMeta,
        });

      if (createUserError || !created.user) {
        return NextResponse.json(
          {
            error:
              createUserError?.message ||
              "Could not initialize instant merchant session.",
          },
          { status: 500 }
        );
      }

      const { data: signInData, error: signInError } =
        await supabase.auth.signInWithPassword({
          email: guestEmail,
          password: guestPassword,
        });

      if (signInError || !signInData.user) {
        return NextResponse.json(
          {
            error:
              signInError?.message ||
              "Created instant merchant account, but failed to start session.",
          },
          { status: 500 }
        );
      }

      activeUser = signInData.user;
    } else if (Object.keys(onboardingMeta).length > 0 && isSupabaseAdminConfigured()) {
      try {
        await createAdminClient().auth.admin.updateUserById(activeUser.id, {
          user_metadata: {
            ...(activeUser.user_metadata ?? {}),
            ...onboardingMeta,
          },
        });
      } catch {
        // Non-fatal metadata update error
      }
    }

    const dbClient = isSupabaseAdminConfigured() ? createAdminClient() : supabase;

    const { data: existingMerchant } = await dbClient
      .from("merchants")
      .select("id, shop_name, brand_color, logo_url")
      .eq("id", activeUser.id)
      .maybeSingle<{
        id: string;
        shop_name: string;
        brand_color: string;
        logo_url: string | null;
      }>();

    const keepExistingShop = formData.get("keepExistingShop") === "true";

    let logoUrl: string | null = existingMerchant?.logo_url ?? null;
    if (logoFile) {
      logoUrl = await uploadShopLogo(activeUser.id, logoFile);
    }

    let merchant: Record<string, unknown> | null = existingMerchant;
    if (!existingMerchant || !keepExistingShop) {
      const { data: upsertedMerchant, error: merchantError } = await dbClient
        .from("merchants")
        .upsert(
          {
            id: activeUser.id,
            shop_name: shopName,
            brand_color: brandColor,
            logo_url: logoUrl,
          },
          { onConflict: "id" }
        )
        .select("*")
        .single();

      if (merchantError || !upsertedMerchant) {
        return NextResponse.json(
          { error: merchantError?.message || "Failed to save merchant profile." },
          { status: 500 }
        );
      }
      merchant = upsertedMerchant;
    }

    const locations = await getLocationsForMerchant(
      activeUser.id,
      activeUser.user_metadata as Record<string, unknown> | undefined,
      address || undefined
    );
    const defaultLoc =
      locations.find((l) => l.is_default) ?? locations[0] ?? null;
    const defaultLocId = defaultLoc?.id ?? null;

    if (defaultLoc && address && !defaultLoc.address) {
      try {
        await dbClient
          .from("locations")
          .update({ address })
          .eq("id", defaultLoc.id)
          .eq("merchant_id", activeUser.id);
      } catch {
        // Non-fatal
      }
    }

    let targetLocationId = defaultLocId;
    try {
      const cookieStore = await cookies();
      const cookieLoc =
        cookieStore.get("nextvisit_active_location")?.value ?? "";
      if (cookieLoc && locations.some((l) => l.id === cookieLoc)) {
        targetLocationId = cookieLoc;
      }
    } catch {
      // Ignore cookie read failures
    }

    let { data: program, error: programError } = await dbClient
      .from("loyalty_programs")
      .insert({
        merchant_id: activeUser.id,
        location_id: targetLocationId,
        stamps_required: stampsRequired,
        reward_title: rewardTitle,
      })
      .select("*")
      .single();

    let usedFallbackMap = false;
    if (programError && isMissingLocationColumnError(programError)) {
      usedFallbackMap = true;
      const plainRes = await dbClient
        .from("loyalty_programs")
        .insert({
          merchant_id: activeUser.id,
          stamps_required: stampsRequired,
          reward_title: rewardTitle,
        })
        .select("*")
        .single();
      program = plainRes.data;
      programError = plainRes.error;
    }

    if (programError || !program) {
      return NextResponse.json(
        { error: programError?.message || "Failed to create loyalty program." },
        { status: 500 }
      );
    }

    if (usedFallbackMap && targetLocationId && isSupabaseAdminConfigured()) {
      try {
        const um = (activeUser.user_metadata ?? {}) as Record<string, unknown>;
        const { locationProgramMap } = parseLocationMappingMetadata(um);
        await createAdminClient().auth.admin.updateUserById(activeUser.id, {
          user_metadata: {
            ...um,
            location_program_map: {
              ...locationProgramMap,
              [program.id]: targetLocationId,
            },
          },
        });
      } catch {
        // Non-fatal
      }
    }

    const response = NextResponse.json({
      merchant,
      program,
      programId: program.id,
    });
    response.cookies.set("nextvisit_active_program", program.id, {
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
      sameSite: "lax",
    });
    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
