import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSafeClient } from "@/lib/supabase/server";
import { getSiteUrl } from "@/lib/site";
import { resolveUserMerchantMembership } from "@/lib/multistore";

function getSafeNextPath(rawNext: string | null): string {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return "/dashboard";
  }
  return rawNext;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const nextPath = getSafeNextPath(url.searchParams.get("next"));

  const origin =
    url.origin && !url.origin.includes("localhost")
      ? url.origin
      : url.origin || getSiteUrl();

  try {
    const supabase = await createSafeClient();
    if (!supabase) {
      return NextResponse.redirect(
        `${origin}/reset-password?error=config`
      );
    }

    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          await resolveUserMerchantMembership(user.id, user.email ?? "");
        }
        return NextResponse.redirect(`${origin}${nextPath}`);
      }
    }

    if (tokenHash && type) {
      const { error } = await supabase.auth.verifyOtp({
        type,
        token_hash: tokenHash,
      });
      if (!error) {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          await resolveUserMerchantMembership(user.id, user.email ?? "");
        }
        return NextResponse.redirect(`${origin}${nextPath}`);
      }
    }
  } catch {
    // Fall through to error redirect
  }

  return NextResponse.redirect(`${origin}/reset-password?error=expired`);
}
