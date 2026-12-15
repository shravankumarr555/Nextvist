import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";

export async function PATCH(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 }
    );
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as {
      address?: string;
      hours?: string;
      celebrationMessage?: string;
      referralEnabled?: boolean;
      referralBonusStamps?: number;
      ownerName?: string;
    };

    const nextMetadata = {
      ...(user.user_metadata ?? {}),
      ...(typeof body.address === "string" ? { address: body.address.trim() } : {}),
      ...(typeof body.hours === "string" ? { hours: body.hours.trim() } : {}),
      ...(typeof body.celebrationMessage === "string"
        ? { celebration_message: body.celebrationMessage.trim() }
        : {}),
      ...(typeof body.referralEnabled === "boolean"
        ? { referral_enabled: body.referralEnabled }
        : {}),
      ...(typeof body.referralBonusStamps === "number"
        ? {
            referral_bonus_stamps: Math.max(
              1,
              Math.min(5, body.referralBonusStamps)
            ),
          }
        : {}),
      ...(typeof body.ownerName === "string"
        ? { owner_name: body.ownerName.trim() }
        : {}),
    };

    if (isSupabaseAdminConfigured()) {
      const { error } = await createAdminClient().auth.admin.updateUserById(
        user.id,
        { user_metadata: nextMetadata }
      );
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
    } else {
      const { error } = await supabase.auth.updateUser({ data: nextMetadata });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
    }

    return NextResponse.json({ ok: true, metadata: nextMetadata });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
