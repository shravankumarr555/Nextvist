import { Navbar, type NavbarSessionUser } from "@/components/Navbar";
import { HomeFuturisticClient } from "@/components/HomeFuturisticClient";
import { PublicFooter } from "@/components/PublicFooter";
import { createSafeClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let initialUser: NavbarSessionUser = { authenticated: false };

  try {
    const supabase = await createSafeClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const dbClient = isSupabaseAdminConfigured()
          ? createAdminClient()
          : supabase;
        const { data: merchant } = await dbClient
          .from("merchants")
          .select("shop_name, brand_color, logo_url")
          .eq("id", user.id)
          .maybeSingle<{
            shop_name: string;
            brand_color: string;
            logo_url: string | null;
          }>();

        const um = (user.user_metadata ?? {}) as Record<string, unknown>;
        initialUser = {
          authenticated: true,
          email: user.email ?? "",
          ownerName: typeof um.owner_name === "string" ? um.owner_name : "",
          shopName: merchant?.shop_name ?? "",
          brandColor: merchant?.brand_color ?? "#18181B",
          logoUrl: merchant?.logo_url ?? null,
        };
      }
    }
  } catch {
    initialUser = { authenticated: false };
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#111827]">
      <Navbar variant="light" initialUser={initialUser} />

      <main className="flex-1">
        <HomeFuturisticClient
          initialLoggedIn={initialUser.authenticated}
          shopName={initialUser.shopName}
        />
      </main>

      <PublicFooter />
    </div>
  );
}
