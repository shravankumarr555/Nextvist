import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/supabase/env";
import { getWalletPass } from "@/lib/wallet-api";

export async function GET(
  _request: Request,
  context: { params: Promise<{ passId: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 }
    );
  }

  try {
    const { passId } = await context.params;
    const dbClient = isSupabaseAdminConfigured()
      ? createAdminClient()
      : await createClient();

    const { data: pass, error } = await dbClient
      .from("customer_passes")
      .select("*")
      .eq("id", passId)
      .maybeSingle();

    if (error || !pass) {
      return NextResponse.json({ error: "Pass not found." }, { status: 404 });
    }

    const wallet = await getWalletPass(pass.wallet_pass_id, pass.id);

    return NextResponse.json({ pass, wallet });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
