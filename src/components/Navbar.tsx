"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { QrCode, LayoutDashboard, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

interface NavbarProps {
  variant?: "warm" | "light" | "dark";
}

export function Navbar({ variant = "warm" }: NavbarProps) {
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;

    let cancelled = false;
    try {
      const supabase = createClient();
      supabase.auth
        .getUser()
        .then(({ data }) => {
          if (!cancelled) {
            setIsLoggedIn(Boolean(data?.user));
          }
        })
        .catch(() => {});
    } catch {
      // Ignore client initialization failures when env vars are absent
    }

    return () => {
      cancelled = true;
    };
  }, []);

  const isDark = variant === "dark";

  return (
    <header
      className={`no-print sticky top-0 z-40 border-b backdrop-blur-xl transition-colors ${
        isDark
          ? "border-white/10 bg-[#1C1917]/90 text-[#F4F2ED]"
          : "border-black/10 bg-[#EFECE6]/92 text-[#18181B]"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className={`flex items-center gap-2.5 transition-opacity hover:opacity-85 ${
            isDark ? "text-[#F4F2ED]" : "text-[#18181B]"
          }`}
        >
          <span
            className={`flex h-9 w-9 items-center justify-center rounded-xl text-xs font-extrabold tracking-tight shadow-xs ${
              isDark
                ? "bg-[#A3E635] text-[#141413]"
                : "bg-[#1C1917] text-[#F4F2ED]"
            }`}
          >
            NV
          </span>
          <span className="text-base font-extrabold tracking-tight">
            NextVisit
          </span>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/start"
            className={`hidden rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors sm:inline-flex sm:items-center sm:gap-1.5 ${
              isDark
                ? "text-stone-300 hover:bg-white/10 hover:text-white"
                : "text-[#52525B] hover:bg-black/5 hover:text-[#18181B]"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Card builder
          </Link>

          {isLoggedIn ? (
            <>
              <Link
                href="/scan"
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                  isDark
                    ? "border-white/15 bg-white/5 text-stone-200 hover:bg-white/10"
                    : "border-black/10 bg-[#F4F2ED] text-[#18181B] hover:bg-white"
                }`}
              >
                <QrCode className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Scanner</span>
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-[#A3E635] px-4 py-1.5 text-sm font-extrabold text-[#141413] shadow-xs transition-all hover:bg-[#bef264]"
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                Dashboard
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                  isDark
                    ? "text-stone-300 hover:bg-white/10 hover:text-white"
                    : "text-[#52525B] hover:bg-black/5 hover:text-[#18181B]"
                }`}
              >
                Log in
              </Link>
              <Link
                href="/start"
                className="rounded-full border border-black/10 bg-[#A3E635] px-4 py-1.5 text-sm font-extrabold text-[#141413] shadow-xs transition-all hover:bg-[#bef264]"
              >
                Create your card
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
