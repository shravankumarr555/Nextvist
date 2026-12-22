import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { StartFlowClient } from "@/components/StartFlowClient";
import { createSafeClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "NextVisit — Create your digital loyalty card",
};

export const dynamic = "force-dynamic";

export default async function StartPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string; mode?: string }>;
}) {
  const params = await searchParams;
  const isNewCardMode = params.new === "1" || params.mode === "new";

  let initialLoggedIn = false;
  let initialEmail: string | null = null;
  let existingCardsCount = 0;
  let initialMerchant: {
    shopName: string;
    brandColor: string;
    logoUrl: string | null;
    category: string;
  } | null = null;

  try {
    const supabase = await createSafeClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      initialLoggedIn = Boolean(user);
      initialEmail = user?.email ?? null;

      if (user) {
        const dbClient = isSupabaseAdminConfigured()
          ? createAdminClient()
          : supabase;

        const [{ data: merchant }, { count }] = await Promise.all([
          dbClient
            .from("merchants")
            .select("shop_name, brand_color, logo_url")
            .eq("id", user.id)
            .maybeSingle<{
              shop_name: string;
              brand_color: string;
              logo_url: string | null;
            }>(),
          dbClient
            .from("loyalty_programs")
            .select("id", { count: "exact", head: true })
            .eq("merchant_id", user.id),
        ]);

        existingCardsCount = count ?? 0;

        if (merchant) {
          const um = (user.user_metadata ?? {}) as Record<string, unknown>;
          initialMerchant = {
            shopName: merchant.shop_name,
            brandColor: merchant.brand_color,
            logoUrl: merchant.logo_url,
            category: typeof um.category === "string" ? um.category : "",
          };
        }
      }
    }
  } catch {
    initialLoggedIn = false;
  }

  return (
    <div className="relative min-h-screen flex flex-col overflow-hidden bg-[#E6E3DD] text-[#18181B]">
      {/* Subtle Tactile Warm Paper Texture */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="warm-paper-dots absolute inset-0 opacity-65" />
        <div className="absolute -left-24 top-12 h-[380px] w-[380px] rounded-full bg-[#F4F2ED]/85 blur-[100px]" />
        <div className="absolute right-0 top-32 h-[360px] w-[360px] rounded-full bg-[#A3E635]/12 blur-[120px]" />
      </div>

      <Navbar
        variant="warm"
        initialUser={
          initialLoggedIn
            ? {
                authenticated: true,
                email: initialEmail ?? "",
                shopName: initialMerchant?.shopName ?? "",
                brandColor: initialMerchant?.brandColor ?? "#18181B",
                logoUrl: initialMerchant?.logoUrl ?? null,
              }
            : { authenticated: false }
        }
      />
      <main className="relative mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <StartFlowClient
          initialLoggedIn={initialLoggedIn}
          initialEmail={initialEmail}
          initialMerchant={initialMerchant}
          existingCardsCount={existingCardsCount}
          isNewCardMode={isNewCardMode}
        />
      </main>
    </div>
  );
}
