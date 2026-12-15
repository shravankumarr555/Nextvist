import { NextResponse } from "next/server";
import { createSafeClient } from "@/lib/supabase/server";

export async function POST() {
  try {
    const supabase = await createSafeClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sign out failed." },
      { status: 500 }
    );
  }
}
