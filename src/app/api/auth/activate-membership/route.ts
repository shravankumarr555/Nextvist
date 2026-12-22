import { NextResponse } from "next/server";
import { createSafeClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { resolveUserMerchantMembership } from "@/lib/multistore";

export async function POST() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: false, membership: null });
  }

  try {
    const supabase = await createSafeClient();
    if (!supabase) {
      return NextResponse.json({ ok: false, membership: null }, { status: 401 });
    }

    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return NextResponse.json({ ok: false, membership: null }, { status: 401 });
    }

    const membership = await resolveUserMerchantMembership(
      user.id,
      user.email ?? ""
    );

    return NextResponse.json({
      ok: true,
      membership,
    });
  } catch (err) {
    console.error("[POST /api/auth/activate-membership] error:", err);
    return NextResponse.json(
      { ok: false, membership: null },
      { status: 500 }
    );
  }
}
