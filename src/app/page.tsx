import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { HomeFuturisticClient } from "@/components/HomeFuturisticClient";

export const dynamic = "force-dynamic";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#E6E3DD] text-[#18181B]">
      <Navbar variant="warm" />

      <main className="flex-1">
        <HomeFuturisticClient />
      </main>

      <footer className="border-t border-black/10 bg-[#EFECE6] py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs font-medium text-[#52525B] sm:flex-row sm:px-6">
          <span>NextVisit — Digital loyalty cards in two minutes</span>
          <div className="flex items-center gap-5">
            <Link
              href="/start"
              className="transition-colors hover:text-[#18181B]"
            >
              Create card
            </Link>
            <Link
              href="/dashboard"
              className="transition-colors hover:text-[#18181B]"
            >
              Merchant dashboard
            </Link>
            <Link
              href="/scan"
              className="transition-colors hover:text-[#18181B]"
            >
              Staff scanner
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
