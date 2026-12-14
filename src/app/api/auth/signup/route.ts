import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/supabase/env";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 }
    );
  }

  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
    };

    const email = body.email?.trim().toLowerCase() ?? "";
    const password = body.password ?? "";

    if (!email || password.length < 6) {
      return NextResponse.json(
        { error: "Valid email and password (at least 6 characters) are required." },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    if (isSupabaseAdminConfigured()) {
      const admin = createAdminClient();
      const { error: createError } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });

      if (createError) {
        const msg = createError.message.toLowerCase();
        if (msg.includes("already") || msg.includes("registered")) {
          return NextResponse.json(
            {
              error:
                "An account with this email already exists. Switch to Log in, or click Launch Card directly on /start without signing up.",
            },
            { status: 409 }
          );
        }
        return NextResponse.json(
          { error: createError.message },
          { status: 400 }
        );
      }

      const { data: signInData, error: signInError } =
        await supabase.auth.signInWithPassword({ email, password });

      if (signInError || !signInData.session) {
        return NextResponse.json(
          { error: signInError?.message || "Account created, but sign-in failed." },
          { status: 500 }
        );
      }

      return NextResponse.json({ user: signInData.user });
    }

    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      user: data.user,
      needsConfirmation: !data.session,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Signup failed." },
      { status: 500 }
    );
  }
}
