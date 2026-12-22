import { NextResponse } from "next/server";
import { createSafeClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";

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

    const body = (await request.json()) as { programId?: string };
    const programId = String(body.programId ?? "").trim();
    if (!programId) {
      return NextResponse.json(
        { error: "programId is required." },
        { status: 400 }
      );
    }

    const dbClient = isSupabaseAdminConfigured() ? createAdminClient() : supabase;
    const { data: program } = await dbClient
      .from("loyalty_programs")
      .select("id")
      .eq("id", programId)
      .eq("merchant_id", user.id)
      .maybeSingle();

    if (!program) {
      return NextResponse.json(
        { error: "Loyalty card not found." },
        { status: 404 }
      );
    }

    const response = NextResponse.json({ ok: true, activeProgramId: program.id });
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
