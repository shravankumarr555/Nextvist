import { randomBytes, randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/supabase/env";
import { normalizeHex } from "@/lib/colors";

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
    const supabase = await createClient();
    const {
      data: { user: currentUser },
    } = await supabase.auth.getUser();

    let activeUser = currentUser;

    // Bypass signup friction: if not yet authenticated, provision an instant confirmed merchant session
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
    }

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

    const dbClient = isSupabaseAdminConfigured() ? createAdminClient() : supabase;

    const { data: existingMerchant } = await dbClient
      .from("merchants")
      .select("logo_url")
      .eq("id", activeUser.id)
      .maybeSingle();

    let logoUrl: string | null = existingMerchant?.logo_url ?? null;
    if (logoFile) {
      logoUrl = await uploadShopLogo(activeUser.id, logoFile);
    }

    const { data: merchant, error: merchantError } = await dbClient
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

    if (merchantError || !merchant) {
      return NextResponse.json(
        { error: merchantError?.message || "Failed to save merchant profile." },
        { status: 500 }
      );
    }

    const { data: program, error: programError } = await dbClient
      .from("loyalty_programs")
      .insert({
        merchant_id: activeUser.id,
        stamps_required: stampsRequired,
        reward_title: rewardTitle,
      })
      .select("*")
      .single();

    if (programError || !program) {
      return NextResponse.json(
        { error: programError?.message || "Failed to create loyalty program." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      merchant,
      program,
      programId: program.id,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
