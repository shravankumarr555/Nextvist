"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  LayoutDashboard,
  Loader2,
  LogOut,
  PlusCircle,
  QrCode,
  Settings,
  Sparkles,
  User,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getContrastTextColor, normalizeHex } from "@/lib/colors";

export interface NavbarSessionUser {
  authenticated: boolean;
  email?: string;
  ownerName?: string;
  shopName?: string;
  brandColor?: string;
  logoUrl?: string | null;
}

interface NavbarProps {
  variant?: "warm" | "light" | "dark";
  initialUser?: NavbarSessionUser;
}

export function Navbar({ variant = "warm", initialUser }: NavbarProps) {
  const router = useRouter();
  const [session, setSession] = useState<NavbarSessionUser>(
    initialUser ?? { authenticated: false }
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadMe() {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as NavbarSessionUser;
        if (!cancelled) {
          setSession(data);
        }
      } catch {
        // Ignore network failure
      }
    }

    void loadMe();

    let unsubscribe: (() => void) | undefined;
    if (isSupabaseConfigured()) {
      try {
        const supabase = createClient();
        const {
          data: { subscription },
        } = supabase.auth.onAuthStateChange((_event, authSession) => {
          if (cancelled) return;
          if (!authSession?.user) {
            setSession({ authenticated: false });
          } else {
            void loadMe();
          }
        });
        unsubscribe = () => subscription.unsubscribe();
      } catch {
        // Ignore client initialization failures when env vars are absent
      }
    }

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;

    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      if (isSupabaseConfigured()) {
        try {
          const supabase = createClient();
          await supabase.auth.signOut();
        } catch {
          // Ignore client signout error
        }
      }
      setSession({ authenticated: false });
      setMenuOpen(false);
      window.dispatchEvent(
        new CustomEvent("nextvisit:auth-changed", {
          detail: { authenticated: false },
        })
      );
      router.push("/");
      router.refresh();
    } finally {
      setIsLoggingOut(false);
    }
  }

  const isDark = variant === "dark";
  const isLoggedIn = session.authenticated;
  const displayTitle =
    session.shopName?.trim() || session.ownerName?.trim() || "My Shop";
  const accentBg = normalizeHex(session.brandColor || "#1C1917", "#1C1917");
  const accentFg = getContrastTextColor(accentBg);
  const initials = (session.shopName || session.ownerName || "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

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
            href={isLoggedIn ? "/start?new=1" : "/start"}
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
                className={`hidden items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors sm:inline-flex ${
                  isDark
                    ? "border-white/15 bg-white/5 text-stone-200 hover:bg-white/10"
                    : "border-black/10 bg-[#F4F2ED] text-[#18181B] hover:bg-white"
                }`}
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>Scanner</span>
              </Link>

              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-[#A3E635] px-3.5 py-1.5 text-xs font-extrabold text-[#141413] shadow-xs transition-all hover:bg-[#bef264] sm:px-4 sm:text-sm"
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                <span>My Shop</span>
              </Link>

              {/* Profile / Shop Avatar Dropdown */}
              <div ref={menuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                  aria-label="Open shop profile menu"
                  className={`flex items-center gap-1.5 rounded-full border p-1 pr-2.5 transition-colors ${
                    isDark
                      ? "border-white/15 bg-white/10 text-white hover:bg-white/15"
                      : "border-black/10 bg-[#F4F2ED] text-[#18181B] shadow-2xs hover:bg-white"
                  }`}
                >
                  {session.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={session.logoUrl}
                      alt={displayTitle}
                      className="h-7 w-7 rounded-full object-cover ring-1 ring-black/10"
                    />
                  ) : initials ? (
                    <span
                      className="flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-extrabold tracking-tight"
                      style={{ backgroundColor: accentBg, color: accentFg }}
                    >
                      {initials}
                    </span>
                  ) : (
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1C1917] text-[#F4F2ED]">
                      <User className="h-3.5 w-3.5" />
                    </span>
                  )}
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${
                      menuOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-64 origin-top-right rounded-2xl border border-black/10 bg-[#F4F2ED] p-2 text-[#18181B] shadow-xl ring-1 ring-black/5"
                  >
                    <div className="border-b border-black/10 px-3 py-2.5">
                      <p className="truncate text-sm font-extrabold text-[#18181B]">
                        {displayTitle}
                      </p>
                      {session.email && (
                        <p className="truncate text-xs text-[#52525B]">
                          {session.email}
                        </p>
                      )}
                    </div>

                    <div className="py-1.5 space-y-0.5">
                      <Link
                        href="/dashboard"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#18181B] transition-colors hover:bg-white"
                      >
                        <LayoutDashboard className="h-4 w-4 text-[#4D7C0F]" />
                        My Shop / Dashboard
                      </Link>

                      <Link
                        href="/start?new=1"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#18181B] transition-colors hover:bg-white"
                      >
                        <PlusCircle className="h-4 w-4 text-[#4D7C0F]" />
                        Create New Card
                      </Link>

                      <Link
                        href="/dashboard/team"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#18181B] transition-colors hover:bg-white"
                      >
                        <Users className="h-4 w-4 text-[#4D7C0F]" />
                        Team &amp; Multi-Store
                      </Link>

                      <Link
                        href="/dashboard/shop"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#18181B] transition-colors hover:bg-white"
                      >
                        <Settings className="h-4 w-4 text-[#52525B]" />
                        Account / Shop Settings
                      </Link>
                    </div>

                    <div className="border-t border-black/10 pt-1.5">
                      <button
                        type="button"
                        role="menuitem"
                        disabled={isLoggingOut}
                        onClick={() => void handleLogout()}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:opacity-60"
                      >
                        {isLoggingOut ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <LogOut className="h-4 w-4" />
                        )}
                        Log out
                      </button>
                    </div>
                  </div>
                )}
              </div>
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
