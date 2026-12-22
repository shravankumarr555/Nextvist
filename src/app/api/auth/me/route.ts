import { NextResponse } from "next/server";
import { createSafeClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ authenticated: false });
  }

  try {
    const supabase = await createSafeClient();
    if (!supabase) {
      return NextResponse.json({ authenticated: false });
    }

    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return NextResponse.json({ authenticated: false });
    }

    const dbClient = isSupabaseAdminConfigured() ? createAdminClient() : supabase;
    const { data: merchant } = await dbClient
      .from("merchants")
      .select("shop_name, brand_color, logo_url")
      .eq("id", user.id)
      .maybeSingle<{
        shop_name: string;
        brand_color: string;
        logo_url: string | null;
      }>();

    const um = (user.user_metadata ?? {}) as Record<string, unknown>;
    const ownerName = typeof um.owner_name === "string" ? um.owner_name : "";

    return NextResponse.json({
      authenticated: true,
      email: user.email ?? "",
      ownerName,
      shopName: merchant?.shop_name ?? "",
      brandColor: merchant?.brand_color ?? "#18181B",
      logoUrl: merchant?.logo_url ?? null,
    });
  } catch {
    return NextResponse.json({ authenticated: false });
  }
}
