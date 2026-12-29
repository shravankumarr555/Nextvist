"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  CreditCard,
  MapPin,
  Menu,
  QrCode,
  Sun,
  Tablet,
  Users,
  X,
} from "lucide-react";
import { getContrastTextColor, normalizeHex } from "@/lib/colors";
import type { StoreLocation, StoreMemberRole } from "@/lib/multistore";

interface DashboardShellProps {
  shopName: string;
  brandColor: string;
  logoUrl?: string | null;
  isMultiStoreEnabled?: boolean;
  locations?: StoreLocation[];
  activeLocationId?: string | null;
  role?: StoreMemberRole;
  children: React.ReactNode;
}

export function DashboardShell({
  shopName,
  brandColor,
  logoUrl,
  isMultiStoreEnabled = false,
  locations = [],
  activeLocationId = null,
  role = "owner",
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [switchingLoc, setSwitchingLoc] = useState(false);

  const accentBg = normalizeHex(brandColor, "#18181B");
  const accentFg = getContrastTextColor(accentBg);
  const isShopHub = pathname === "/dashboard/shop";

  const navItems =
    role === "staff"
      ? [
          { href: "/dashboard/customers", label: "Customers", icon: Users, exact: false },
          { href: "/scan", label: "Stamp", icon: QrCode, center: true },
          { href: "/dashboard/kiosk", label: "Tablet", icon: Tablet, exact: false },
        ]
      : role === "manager"
      ? [
          { href: "/dashboard", label: "Today", icon: Sun, exact: true },
          { href: "/dashboard/customers", label: "Customers", icon: Users, exact: false },
          { href: "/scan", label: "Stamp", icon: QrCode, center: true },
          { href: "/dashboard/kiosk", label: "Tablet", icon: Tablet, exact: false },
          { href: "/dashboard/locations", label: "Branch", icon: MapPin, exact: false },
        ]
      : [
          { href: "/dashboard", label: "Today", icon: Sun, exact: true },
          { href: "/dashboard/customers", label: "Customers", icon: Users, exact: false },
          { href: "/scan", label: "Stamp", icon: QrCode, center: true },
          { href: "/dashboard/messages", label: "Messages", icon: Bell, exact: false },
          { href: "/dashboard/card", label: "Card", icon: CreditCard, exact: false },
        ];

  const initials =
    (shopName || "NV")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("") || "NV";

  async function handleLocationChange(nextLocId: string) {
    setSwitchingLoc(true);
    try {
      await fetch("/api/locations/active", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locationId: nextLocId || null }),
      });
      router.refresh();
    } finally {
      setSwitchingLoc(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#2C2830] text-[#F8F7FA] pb-24">
      {/* Persistent Sleek Charcoal Top Header */}
      <header className="no-print sticky top-0 z-40 border-b border-[#6B587C]/45 bg-[#2C2830]/95 text-[#F8F7FA] backdrop-blur-xl shadow-sm">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-2 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <Link
              href="/"
              aria-label="NextVisit Home"
              title="Back to NextVisit homepage"
              className="flex shrink-0 items-center gap-2 rounded-full transition-opacity hover:opacity-85"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F3BF4C] text-xs font-extrabold tracking-tight text-[#2C2830] shadow-sm">
                NV
              </span>
              <span className="hidden text-sm font-extrabold tracking-tight text-[#F8F7FA] sm:inline">
                NextVisit
              </span>
            </Link>

            <span className="hidden text-[#6B587C] sm:inline" aria-hidden="true">
              /
            </span>

            <Link
              href={role === "staff" ? "/scan" : "/dashboard"}
              className="flex min-w-0 items-center gap-2 transition-opacity hover:opacity-85"
            >
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoUrl}
                  alt={shopName}
                  className="h-7 w-7 shrink-0 rounded-full object-cover ring-2 ring-[#F3BF4C]/50"
                />
              ) : (
                <span
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold tracking-tight ring-2 ring-[#F3BF4C]/50"
                  style={{ backgroundColor: accentBg, color: accentFg }}
                >
                  {initials}
                </span>
              )}
              <span className="max-w-[95px] truncate text-sm font-bold tracking-tight text-[#F8F7FA] sm:max-w-[200px] sm:text-base">
                {shopName || "My Shop"}
              </span>
            </Link>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Location Switcher — ONLY rendered when Multi-Store has 2+ branches */}
            {isMultiStoreEnabled && locations.length > 1 && (
              <div className="flex items-center gap-1.5 rounded-full border border-[#6B587C]/65 bg-[#6B587C]/35 px-3 py-1.5 text-xs font-bold text-[#F8F7FA]">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#F3BF4C]" />
                <select
                  aria-label="Select branch location"
                  disabled={switchingLoc || (locations.length === 1 && role !== "owner")}
                  value={activeLocationId ?? ""}
                  onChange={(e) => void handleLocationChange(e.target.value)}
                  className="max-w-[110px] truncate bg-transparent text-xs font-bold text-[#F8F7FA] outline-none sm:max-w-[180px]"
                >
                  {role === "owner" && (
                    <option value="" className="bg-[#362F3D] text-[#F8F7FA]">
                      All Locations
                    </option>
                  )}
                  {locations.map((loc) => (
                    <option
                      key={loc.id}
                      value={loc.id}
                      className="bg-[#362F3D] text-[#F8F7FA]"
                    >
                      {loc.name} ({loc.store_code})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {isMultiStoreEnabled && role === "owner" && (
              <Link
                href="/dashboard/locations"
                aria-label="Locations and Team"
                title="Locations & Team"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#6B587C]/60 bg-[#362F3D] text-[#F8F7FA] transition-colors hover:bg-[#6B587C] sm:h-10 sm:w-10"
              >
                <Users className="h-4 w-4 text-[#F3BF4C]" />
              </Link>
            )}

            <Link
              href={isShopHub ? "/dashboard" : "/dashboard/shop"}
              aria-label={isShopHub ? "Close Shop Hub" : "Open Shop Hub"}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#6B587C]/60 bg-[#362F3D] text-[#F8F7FA] transition-colors hover:bg-[#6B587C] sm:h-10 sm:w-10"
            >
              {isShopHub ? (
                <X className="h-4 w-4 sm:h-5 sm:w-5" />
              ) : (
                <Menu className="h-4 w-4 sm:h-5 sm:w-5" />
              )}
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>

      {/* Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Merchant navigation"
        className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-[#6B587C]/45 bg-[#231F27]/95 backdrop-blur-xl"
      >
        <div
          className={`mx-auto grid h-18 max-w-5xl items-center px-2 ${
            navItems.length === 3 ? "grid-cols-3" : "grid-cols-5"
          }`}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            if (item.center) {
              return (
                <div key={item.href} className="flex justify-center">
                  <Link
                    href={item.href}
                    className="btn-3d-gold -mt-4 flex flex-col items-center justify-center rounded-2xl px-5 py-2 ring-4 ring-[#2C2830]"
                  >
                    <Icon className="h-5 w-5" />
                    <span className="mt-0.5 text-[10px] font-extrabold tracking-wide">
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
                className={`flex min-w-0 flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-bold transition-colors ${
                  isActive
                    ? "text-[#F3BF4C]"
                    : "text-[#C5BCD0] hover:text-[#F8F7FA]"
                }`}
              >
                <Icon
                  className={`h-5 w-5 shrink-0 ${
                    isActive ? "stroke-[2.4]" : "stroke-[1.9]"
                  }`}
                />
                <span className="max-w-full truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
