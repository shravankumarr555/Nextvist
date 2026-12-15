"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { QrCode, LayoutDashboard, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

interface NavbarProps {
  variant?: "light" | "dark";
}

export function Navbar({ variant = "light" }: NavbarProps) {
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
          ? "border-white/10 bg-[#06080F]/75 text-white"
          : "border-zinc-200/80 bg-white/85 text-zinc-950"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className={`flex items-center gap-2.5 transition-opacity hover:opacity-85 ${
            isDark ? "text-white" : "text-zinc-950"
          }`}
        >
          <span
            className={`flex h-8 w-8 items-center justify-center rounded-xl text-xs font-bold tracking-tight ${
              isDark
                ? "bg-gradient-to-br from-indigo-500 via-cyan-400 to-emerald-400 text-slate-950 shadow-[0_0_20px_rgba(99,102,241,0.45)]"
                : "bg-zinc-950 text-white"
            }`}
          >
            NV
          </span>
          <span className="text-base font-semibold tracking-tight">
            NextVisit
          </span>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/start"
            className={`hidden rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors sm:inline-flex sm:items-center sm:gap-1.5 ${
              isDark
                ? "text-slate-300 hover:bg-white/10 hover:text-white"
                : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Card builder
          </Link>

          {isLoggedIn ? (
            <>
              <Link
                href="/scan"
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  isDark
                    ? "border-white/15 bg-white/[0.04] text-slate-200 hover:bg-white/10"
                    : "border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50"
                }`}
              >
                <QrCode className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Scanner</span>
              </Link>
              <Link
                href="/dashboard"
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold transition-all ${
                  isDark
                    ? "bg-white text-slate-950 hover:bg-cyan-100 shadow-[0_0_20px_rgba(255,255,255,0.2)]"
                    : "bg-zinc-950 text-white hover:bg-zinc-800"
                }`}
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                Dashboard
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  isDark
                    ? "text-slate-300 hover:bg-white/10 hover:text-white"
                    : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950"
                }`}
              >
                Log in
              </Link>
              <Link
                href="/start"
                className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-all ${
                  isDark
                    ? "bg-gradient-to-r from-indigo-500 via-cyan-500 to-emerald-500 text-slate-950 shadow-[0_0_24px_rgba(6,182,212,0.4)] hover:brightness-110"
                    : "bg-zinc-950 text-white hover:bg-zinc-800"
                }`}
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
