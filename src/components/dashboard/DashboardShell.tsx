"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  CreditCard,
  Menu,
  QrCode,
  Sun,
  Users,
  X,
} from "lucide-react";
import { getContrastTextColor, normalizeHex } from "@/lib/colors";

interface DashboardShellProps {
  shopName: string;
  brandColor: string;
  logoUrl?: string | null;
  children: React.ReactNode;
}

export function DashboardShell({
  shopName,
  brandColor,
  logoUrl,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const accentBg = normalizeHex(brandColor, "#18181B");
  const accentFg = getContrastTextColor(accentBg);
  const isShopHub = pathname === "/dashboard/shop";

  const navItems = [
    { href: "/dashboard", label: "Today", icon: Sun, exact: true },
    { href: "/dashboard/customers", label: "Customers", icon: Users, exact: false },
    { href: "/scan", label: "Stamp", icon: QrCode, center: true },
    { href: "/dashboard/messages", label: "Messages", icon: Bell, exact: false },
    { href: "/dashboard/card", label: "Card", icon: CreditCard, exact: false },
  ];

  const initials = (shopName || "NV")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("") || "NV";

  return (
    <div className="min-h-screen flex flex-col bg-[#E6E3DD] text-[#18181B] pb-24">
      {/* Persistent Top Header */}
      <header className="no-print sticky top-0 z-40 border-b border-black/10 bg-[#EFECE6]/92 backdrop-blur-xl">
        <div className="mx-auto flex h-15 max-w-4xl items-center justify-between px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href="/"
              aria-label="NextVisit Home"
              title="Back to NextVisit homepage"
              className="flex shrink-0 items-center gap-2 rounded-xl transition-opacity hover:opacity-80"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#1C1917] text-[11px] font-extrabold tracking-tight text-[#F4F2ED] shadow-xs">
                NV
              </span>
              <span className="hidden text-sm font-extrabold tracking-tight text-zinc-950 sm:inline">
                NextVisit
              </span>
            </Link>

            <span className="text-zinc-300" aria-hidden="true">
              /
            </span>

            <Link
              href="/dashboard"
              className="flex min-w-0 items-center gap-2 transition-opacity hover:opacity-80"
            >
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoUrl}
                  alt={shopName}
                  className="h-7 w-7 shrink-0 rounded-lg object-cover ring-1 ring-black/10"
                />
              ) : (
                <span
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[10px] font-extrabold tracking-tight shadow-xs"
                  style={{ backgroundColor: accentBg, color: accentFg }}
                >
                  {initials}
                </span>
              )}
              <span className="truncate text-sm font-bold tracking-tight text-zinc-950 sm:text-base">
                {shopName || "My Shop"}
              </span>
            </Link>
          </div>

          <Link
            href={isShopHub ? "/dashboard" : "/dashboard/shop"}
            aria-label={isShopHub ? "Close Shop Hub" : "Open Shop Hub"}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-black/10 bg-[#F4F2ED] text-[#18181B] shadow-2xs transition-colors hover:bg-white"
          >
            {isShopHub ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>

      {/* Fixed 5-Tab Bottom Navigation Bar */}
      <nav
        aria-label="Merchant navigation"
        className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-black/10 bg-[#EFECE6]/95 backdrop-blur-xl"
      >
        <div className="mx-auto grid h-18 max-w-4xl grid-cols-5 items-center px-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            if (item.center) {
              return (
                <div key={item.href} className="flex justify-center">
                  <Link
                    href={item.href}
                    className="-mt-4 flex flex-col items-center justify-center rounded-2xl px-4 py-2 shadow-lg ring-4 ring-[#E6E3DD] transition-transform hover:scale-105 active:scale-95"
                    style={{ backgroundColor: accentBg, color: accentFg }}
                  >
                    <Icon className="h-5 w-5" />
                    <span className="mt-0.5 text-[10px] font-bold tracking-wide">
                      {item.label}
                    </span>
                  </Link>
                </div>
              );
            }

            const isActive = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 py-1.5 text-[11px] font-semibold transition-colors ${
                  isActive
                    ? "text-zinc-950"
                    : "text-zinc-400 hover:text-zinc-700"
                }`}
              >
                <Icon
                  className={`h-5 w-5 ${
                    isActive ? "stroke-[2.4]" : "stroke-[1.9]"
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
