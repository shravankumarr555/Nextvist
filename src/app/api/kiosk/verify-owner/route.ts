import { NextResponse } from "next/server";
import { createSafeClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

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

    if (authError || !user || !user.email) {
      return NextResponse.json(
        { error: "Please log in to reset your Counter Tablet PIN." },
        { status: 401 }
      );
    }

    const body = (await request.json()) as { password?: string };
    const password = String(body.password ?? "");
    if (!password) {
      return NextResponse.json(
        { error: "Enter your account password to continue." },
        { status: 400 }
      );
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password,
    });

    if (signInError) {
      return NextResponse.json(
        { error: "Incorrect account password." },
        { status: 401 }
      );
    }

    return NextResponse.json({
      ok: true,
      redirectTo: "/dashboard/shop?resetPin=1",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
