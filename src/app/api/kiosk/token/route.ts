import { NextResponse } from "next/server";
import { createSafeClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import { createKioskStampToken } from "@/lib/kiosk-token";
import { resolveUserMerchantMembership } from "@/lib/multistore";

export async function GET(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const programId = searchParams.get("programId")?.trim() ?? "";
    const locationId = searchParams.get("locationId")?.trim() || null;
    const storeCode = searchParams.get("storeCode")?.trim() || null;
    if (!programId) {
      return NextResponse.json(
        { error: "programId is required." },
        { status: 400 }
      );
    }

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
    const merchantOwnerId = membership?.merchantId ?? user.id;

    const dbClient = isSupabaseAdminConfigured() ? createAdminClient() : supabase;
    const { data: program } = await dbClient
      .from("loyalty_programs")
      .select("id, merchant_id")
      .eq("id", programId)
      .eq("merchant_id", merchantOwnerId)
      .maybeSingle();

    if (!program) {
      return NextResponse.json(
        { error: "Loyalty card not found." },
        { status: 404 }
      );
    }

    const issued = await createKioskStampToken(program.id, merchantOwnerId, 45, {
      locationId,
      storeCode,
    });
    return NextResponse.json(issued);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
