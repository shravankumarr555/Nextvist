import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/supabase/env";
import { normalizeHex } from "@/lib/colors";
import { resolveUserMerchantMembership } from "@/lib/multistore";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ programId: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 }
    );
  }

  try {
    const { programId } = await context.params;
    const supabase = await createClient();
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
        { error: "Only the shop owner can edit loyalty card settings." },
        { status: 403 }
      );
    }

    const dbClient = isSupabaseAdminConfigured() ? createAdminClient() : supabase;

    const { data: existingProgram, error: fetchError } = await dbClient
      .from("loyalty_programs")
      .select("id, merchant_id")
      .eq("id", programId)
      .eq("merchant_id", user.id)
      .single();

    if (fetchError || !existingProgram) {
      return NextResponse.json(
        { error: "Loyalty program not found." },
        { status: 404 }
      );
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
    const removeLogo = formData.get("removeLogo") === "true";
    const logoEntry = formData.get("logo");
    const logoFile = logoEntry instanceof File && logoEntry.size > 0 ? logoEntry : null;

    if (!shopName || !rewardTitle) {
      return NextResponse.json(
        { error: "Shop name and reward title are required." },
        { status: 400 }
      );
    }

    const { data: currentMerchant } = await dbClient
      .from("merchants")
      .select("logo_url")
      .eq("id", user.id)
      .single();

    let logoUrl: string | null = removeLogo ? null : currentMerchant?.logo_url ?? null;

    if (logoFile) {
      const ext = logoFile.name.split(".").pop()?.toLowerCase() || "png";
      const safeExt = ["png", "jpg", "jpeg", "webp", "svg"].includes(ext)
        ? ext
        : "png";
      const filePath = `${user.id}/logo-${Date.now()}.${safeExt}`;
      const arrayBuffer = await logoFile.arrayBuffer();

      const { error: uploadError } = await dbClient.storage
        .from("shop-logos")
        .upload(filePath, Buffer.from(arrayBuffer), {
          contentType: logoFile.type || "image/png",
          upsert: true,
        });

      if (uploadError) {
        return NextResponse.json(
          { error: `Logo upload failed: ${uploadError.message}` },
          { status: 500 }
        );
      }

      const { data: urlData } = dbClient.storage
        .from("shop-logos")
        .getPublicUrl(filePath);
      logoUrl = urlData.publicUrl;
    }

    const { data: merchant, error: merchantError } = await dbClient
      .from("merchants")
      .update({
        shop_name: shopName,
        brand_color: brandColor,
        logo_url: logoUrl,
      })
      .eq("id", user.id)
      .select("*")
      .single();

    if (merchantError || !merchant) {
      return NextResponse.json(
        { error: merchantError?.message || "Failed to update merchant." },
        { status: 500 }
      );
    }

    const { data: program, error: programError } = await dbClient
      .from("loyalty_programs")
      .update({
        stamps_required: stampsRequired,
        reward_title: rewardTitle,
      })
      .eq("id", programId)
      .eq("merchant_id", user.id)
      .select("*")
      .single();

    if (programError || !program) {
      return NextResponse.json(
        { error: programError?.message || "Failed to update loyalty program." },
        { status: 500 }
      );
    }

    return NextResponse.json({ merchant, program });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
