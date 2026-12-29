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

  const isDark = variant === "dark" || variant === "warm" || true;
  const isLoggedIn = session.authenticated;
  const displayTitle =
    session.shopName?.trim() || session.ownerName?.trim() || "My Shop";
  const accentBg = normalizeHex(session.brandColor || "#6B587C", "#6B587C");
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
          ? "border-[#6B587C]/40 bg-[#2C2830]/95 text-[#F8F7FA]"
          : "border-[#6B587C]/40 bg-[#2C2830]/95 text-[#F8F7FA]"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-[#F8F7FA] transition-opacity hover:opacity-85"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F3BF4C] text-xs font-extrabold tracking-tight text-[#2C2830] shadow-xs">
            NV
          </span>
          <span className="text-base font-extrabold tracking-tight">
            NextVisit
          </span>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-3">
          <Link
            href={isLoggedIn ? "/start?new=1" : "/start"}
            className="hidden rounded-full px-3.5 py-1.5 text-sm font-semibold text-[#C5BCD0] transition-colors hover:bg-[#6B587C]/30 hover:text-[#F8F7FA] sm:inline-flex sm:items-center sm:gap-1.5"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#F3BF4C]" />
            Card builder
          </Link>

          {isLoggedIn ? (
            <>
              <Link
                href="/scan"
                className="hidden items-center gap-1.5 rounded-full border border-[#6B587C]/50 bg-[#6B587C]/30 px-3.5 py-1.5 text-sm font-semibold text-[#F8F7FA] transition-colors hover:bg-[#6B587C]/50 sm:inline-flex"
              >
                <QrCode className="h-3.5 w-3.5 text-[#F3BF4C]" />
                <span>Scanner</span>
              </Link>

              <Link
                href="/dashboard"
                className="btn-3d-gold inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold sm:px-4 sm:text-sm"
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
                  className="flex items-center gap-1.5 rounded-full border border-[#6B587C]/55 bg-[#6B587C]/35 p-1 pr-2.5 text-[#F8F7FA] transition-colors hover:bg-[#6B587C]/55"
                >
                  {session.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={session.logoUrl}
                      alt={displayTitle}
                      className="h-7 w-7 rounded-full object-cover ring-1 ring-[#F3BF4C]/40"
                    />
                  ) : initials ? (
                    <span
                      className="flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-extrabold tracking-tight ring-1 ring-[#F3BF4C]/40"
                      style={{ backgroundColor: accentBg, color: accentFg }}
                    >
                      {initials}
                    </span>
                  ) : (
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F3BF4C] text-[#2C2830]">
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
                    className="absolute right-0 mt-2 w-64 origin-top-right rounded-2xl border border-[#6B587C]/60 bg-[#362F3D] p-2 text-[#F8F7FA] shadow-2xl ring-1 ring-black/25"
                  >
                    <div className="border-b border-[#6B587C]/40 px-3 py-2.5">
                      <p className="truncate text-sm font-extrabold text-[#F8F7FA]">
                        {displayTitle}
                      </p>
                      {session.email && (
                        <p className="truncate text-xs text-[#C5BCD0]">
                          {session.email}
                        </p>
                      )}
                    </div>

                    <div className="py-1.5 space-y-0.5">
                      <Link
                        href="/dashboard"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#F8F7FA] transition-colors hover:bg-[#6B587C]/45"
                      >
                        <LayoutDashboard className="h-4 w-4 text-[#F3BF4C]" />
                        My Shop / Dashboard
                      </Link>

                      <Link
                        href="/start?new=1"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#F8F7FA] transition-colors hover:bg-[#6B587C]/45"
                      >
                        <PlusCircle className="h-4 w-4 text-[#F3BF4C]" />
                        Create New Card
                      </Link>

                      <Link
                        href="/dashboard/team"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#F8F7FA] transition-colors hover:bg-[#6B587C]/45"
                      >
                        <Users className="h-4 w-4 text-[#F3BF4C]" />
                        Team &amp; Multi-Store
                      </Link>

                      <Link
                        href="/dashboard/shop"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#F8F7FA] transition-colors hover:bg-[#6B587C]/45"
                      >
                        <Settings className="h-4 w-4 text-[#C5BCD0]" />
                        Account / Shop Settings
                      </Link>
                    </div>

                    <div className="border-t border-[#6B587C]/40 pt-1.5">
                      <button
                        type="button"
                        role="menuitem"
                        disabled={isLoggingOut}
                        onClick={() => void handleLogout()}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[#F3BF4C] transition-colors hover:bg-[#6B587C]/35 disabled:opacity-60"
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
                className="rounded-full px-3.5 py-1.5 text-sm font-semibold text-[#C5BCD0] transition-colors hover:bg-[#6B587C]/30 hover:text-[#F8F7FA]"
              >
                Log in
              </Link>
              <Link
                href="/start"
                className="btn-3d-gold rounded-full px-4 py-1.5 text-sm font-extrabold"
              >
                Start Free Trial
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
