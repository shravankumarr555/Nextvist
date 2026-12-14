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

    const { data: pass } = await dbClient
      .from("customer_passes")
      .select("id, wallet_pass_id")
      .eq("id", passId)
      .maybeSingle();

    if (!pass) {
      return NextResponse.json({ error: "Pass not found." }, { status: 404 });
    }

    const wallet = await getWalletPass(pass.wallet_pass_id, pass.id);

    if (wallet.applePass) {
      const cleanedBase64 = wallet.applePass.replace(
        /^data:application\/vnd\.apple\.pkpass;base64,/i,
        ""
      );
      const buffer = Buffer.from(cleanedBase64, "base64");
      return new NextResponse(buffer, {
        status: 200,
        headers: {
          "Content-Type": "application/vnd.apple.pkpass",
          "Content-Disposition": `attachment; filename="nextvisit-${pass.id.slice(0, 8)}.pkpass"`,
          "Cache-Control": "no-store",
        },
      });
    }

    if (wallet.shareUrl && wallet.shareUrl.startsWith("http")) {
      return NextResponse.redirect(wallet.shareUrl);
    }

    return NextResponse.json(
      { error: "Apple Wallet .pkpass file is not available in mock mode." },
      { status: 404 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
