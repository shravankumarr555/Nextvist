import { Navbar } from "@/components/Navbar";
import { HomeFuturisticClient } from "@/components/HomeFuturisticClient";
import { PublicFooter } from "@/components/PublicFooter";

export const dynamic = "force-dynamic";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#E6E3DD] text-[#18181B]">
      <Navbar variant="warm" />

      <main className="flex-1">
        <HomeFuturisticClient />
      </main>

      <PublicFooter />
    </div>
  );
}
