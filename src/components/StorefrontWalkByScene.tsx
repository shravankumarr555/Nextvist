"use client";

import type { CSSProperties } from "react";
import { motion } from "framer-motion";
import { QrCode, Smartphone } from "lucide-react";
import { getContrastTextColor, normalizeHex } from "@/lib/colors";
import { getShopInitials } from "@/lib/onboarding-presets";

export interface StorefrontWalkBySceneProps {
  shopName?: string;
  brandColor?: string;
  accentColor?: string;
  logoUrl?: string | null;
  address?: string;
  walkByMessage?: string;
  compact?: boolean;
}

function extractLocalityLabel(rawAddress?: string): string {
  const cleaned = (rawAddress ?? "").trim();
  if (!cleaned) return "Main Rd";
  const firstPart = cleaned.split(",")[0]?.trim() || cleaned;
  return firstPart.length > 18 ? `${firstPart.slice(0, 17)}…` : firstPart;
}

export function StorefrontWalkByScene({
  shopName = "NextVisit Shop",
  brandColor = "#29211E",
  accentColor = "#A3E635",
  logoUrl = null,
  address = "",
  walkByMessage = "You're near NextVisit Shop. 2 stamps to go.",
  compact = false,
}: StorefrontWalkBySceneProps) {
  const displayShop = shopName.trim() || "Your Shop";
  const bg = normalizeHex(brandColor, "#29211E");
  const accent = normalizeHex(accentColor, "#A3E635");
  const initials = getShopInitials(displayShop);
  const badgeFg = getContrastTextColor(accent);
  const localityLabel = extractLocalityLabel(address);

  return (
    <div
      className={`mx-auto w-full select-none ${
        compact ? "max-w-[360px]" : "max-w-[420px]"
      }`}
    >
      {/* Live Floating Lock-Screen Notification Banner */}
      <motion.div
        key={walkByMessage}
        initial={{ opacity: 0, y: -12, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 22 }}
        className="relative z-20 mb-3 rounded-2xl border border-black/15 bg-[#1C1917]/95 p-3.5 text-left text-[#F4F2ED] shadow-[0_16px_38px_-10px_rgba(28,25,23,0.45)] backdrop-blur-xl"
      >
        <div className="flex items-start gap-3">
          {/* Circular Monogram / Shop Logo Icon */}
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoUrl}
              alt={displayShop}
              className="h-9 w-9 shrink-0 rounded-full bg-white object-cover ring-2 ring-white/25"
            />
          ) : (
            <div className="relative flex h-9 w-9 shrink-0 items-center justify-center">
              <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
                <path
                  d="M32 2 L38 7 L46 5 L50 12 L58 14 L58 22 L63 29 L59 36 L61 44 L54 48 L52 56 L44 57 L38 62 L32 58 L26 62 L20 57 L12 56 L10 48 L3 44 L5 36 L1 29 L6 22 L6 14 L14 12 L18 5 L26 7 Z"
                  fill={accent}
                />
              </svg>
              <span
                className="absolute text-[10px] font-extrabold tracking-tight"
                style={{ color: badgeFg }}
              >
                {initials}
              </span>
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-xs font-extrabold tracking-tight text-white">
                {displayShop}
              </p>
              <span className="shrink-0 text-[10px] font-medium text-stone-400">
                now
              </span>
            </div>
            <p className="mt-0.5 text-xs font-medium leading-snug text-stone-200">
              {walkByMessage}
            </p>
          </div>
        </div>
      </motion.div>

      {/* 2.5D Isometric Illustrated Neighborhood & Storefront Scene */}
      <div className="relative overflow-hidden rounded-3xl border border-black/10 bg-gradient-to-b from-[#DCE7EE] via-[#ECE7DF] to-[#DDD6C9] pt-4 shadow-[0_20px_50px_-20px_rgba(28,25,23,0.28)]">
        {/* Soft Sunlit Clouds & Background Neighborhood Silhouettes */}
        <div className="pointer-events-none relative h-14 px-4">
          {/* Warm Sun Glow */}
          <div className="absolute right-8 top-0 h-10 w-10 rounded-full bg-[#FDE68A]/75 blur-sm" />
          {/* Soft Clouds */}
          <div className="absolute left-6 top-2 h-4 w-16 rounded-full bg-white/70" />
          <div className="absolute left-12 top-1 h-5 w-10 rounded-full bg-white/75" />
          <div className="absolute right-20 top-3 h-3.5 w-14 rounded-full bg-white/65" />

          {/* Pastel Neighboring Buildings Left & Right */}
          <div className="absolute bottom-0 left-3 h-12 w-12 rounded-t-lg border border-black/5 bg-[#E7D8C9] shadow-2xs">
            <div className="mx-2 mt-2 grid grid-cols-2 gap-1">
              <div className="h-2.5 rounded-xs bg-[#CBD5E1]/80" />
              <div className="h-2.5 rounded-xs bg-[#CBD5E1]/80" />
            </div>
          </div>
          <div className="absolute bottom-0 right-3 h-14 w-14 rounded-t-lg border border-black/5 bg-[#D8DFD5] shadow-2xs">
            <div className="mx-2 mt-2 grid grid-cols-2 gap-1">
              <div className="h-3 rounded-xs bg-white/60" />
              <div className="h-3 rounded-xs bg-white/60" />
              <div className="h-3 rounded-xs bg-white/60" />
              <div className="h-3 rounded-xs bg-white/60" />
            </div>
          </div>
        </div>

        {/* Main Street Stage */}
        <div className="relative z-10 flex items-end justify-center gap-2 px-3 pb-1">
          {/* Streetlamp + Green Locality Street Sign */}
          <div className="relative flex shrink-0 flex-col items-center self-end pb-1">
            {/* Green Locality Sign */}
            <div className="mb-1 flex items-center gap-1 rounded-md border border-emerald-950/30 bg-[#166534] px-2 py-0.5 text-[9px] font-bold tracking-wide text-white shadow-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-[#A3E635]" />
              <span className="max-w-[78px] truncate">{localityLabel}</span>
            </div>
            {/* Lamp Head */}
            <div className="h-2.5 w-4 rounded-t-full bg-[#29211E] ring-1 ring-amber-200/70" />
            <div className="h-1.5 w-3 rounded-b-sm bg-[#FDE68A] shadow-[0_4px_14px_rgba(253,230,138,0.85)]" />
            {/* Post */}
            <div className="h-24 w-1.5 bg-[#3F3A36]" />
            <div className="h-1.5 w-4 rounded-t-sm bg-[#29211E]" />
          </div>

          {/* 2.5D Illustrated Shopfront */}
          <div
            className="relative w-full max-w-[238px] rounded-t-2xl border border-black/15 bg-[#F4F2ED] shadow-[8px_8px_0px_rgba(28,25,23,0.12)]"
            style={{ transform: "perspective(650px) rotateY(-2deg)" }}
          >
            {/* Dynamic Shop Fascia Signboard (Circular Monogram + Business Name) */}
            <div className="flex items-center gap-2 rounded-t-2xl border-b border-black/10 bg-[#1C1917] px-3 py-2 text-[#F4F2ED]">
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoUrl}
                  alt={displayShop}
                  className="h-6 w-6 shrink-0 rounded-full bg-white object-cover ring-1 ring-white/30"
                />
              ) : (
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[9px] font-extrabold shadow-xs"
                  style={{ backgroundColor: accent, color: badgeFg }}
                >
                  {initials}
                </span>
              )}
              <span className="truncate text-xs font-extrabold tracking-tight text-white">
                {displayShop}
              </span>
            </div>

            {/* Striped 2.5D Awning */}
            <div
              className="warm-awning-stripes relative h-5 w-full border-b border-black/15 shadow-sm"
              style={{ "--awning-brand": bg } as CSSProperties}
            >
              {/* Subtle awning scallop shadow */}
              <div className="absolute inset-x-0 -bottom-1.5 flex justify-between px-0.5">
                {Array.from({ length: 10 }).map((_, idx) => (
                  <span
                    key={idx}
                    className="h-2 w-4 rounded-b-full border-b border-black/15"
                    style={{
                      backgroundColor: idx % 2 === 0 ? bg : "#F4F2ED",
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Glowing Shop Window + Interior Shelves + Entrance Door */}
            <div className="grid grid-cols-12 gap-2 px-2.5 pb-2 pt-3.5">
              {/* Warm Glowing Display Window */}
              <div className="col-span-7 relative flex h-20 flex-col justify-between overflow-hidden rounded-xl border border-[#29211E]/25 bg-gradient-to-b from-[#FEF3C7] via-[#FDE68A]/70 to-[#F59E0B]/30 p-2 shadow-inner">
                {/* Hanging Warm Bulb */}
                <div className="mx-auto h-2 w-3 rounded-b-full bg-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.95)]" />

                {/* Interior Shelves */}
                <div className="space-y-1.5">
                  <div className="flex items-end gap-1 border-b-2 border-[#78350F]/45 pb-0.5">
                    <span className="h-3 w-2 rounded-t-xs bg-[#29211E]/75" />
                    <span className="h-3.5 w-2.5 rounded-t-xs bg-[#B45309]/80" />
                    <span className="h-2.5 w-2 rounded-t-xs bg-[#15803D]/80" />
                  </div>
                  <div className="flex items-end gap-1.5 border-b-2 border-[#78350F]/45 pb-0.5">
                    <span className="h-2.5 w-3 rounded-t-xs bg-[#9A3412]/75" />
                    <span className="h-3 w-2 rounded-t-xs bg-[#1C1917]/70" />
                  </div>
                </div>
              </div>

              {/* Shop Door */}
              <div className="col-span-5 flex h-20 flex-col items-center justify-end rounded-t-xl border border-[#29211E]/30 bg-[#29211E] p-1.5">
                <div className="h-11 w-full rounded-sm border border-amber-100/25 bg-gradient-to-b from-[#FEF3C7]/35 to-[#78350F]/20" />
                <div className="mt-1 flex w-full items-center justify-end pr-1">
                  <span className="h-1 w-1 rounded-full bg-amber-300" />
                </div>
              </div>
            </div>

            {/* Potted Plants Flanking Base */}
            <div className="flex items-end justify-between px-2 pb-1">
              <div className="flex flex-col items-center">
                <span className="h-2.5 w-4 rounded-full bg-[#4D7C0F]" />
                <span className="h-2 w-3 rounded-b-sm bg-[#B45309]" />
              </div>
              <div className="h-1.5 w-16 rounded-full bg-[#D6D3CD]" />
              <div className="flex flex-col items-center">
                <span className="h-2.5 w-4 rounded-full bg-[#15803D]" />
                <span className="h-2 w-3 rounded-b-sm bg-[#B45309]" />
              </div>
            </div>
          </div>

          {/* Sidewalk A-Frame "Get your card" QR Standee */}
          <div className="relative flex shrink-0 flex-col items-center pb-1">
            <div className="flex w-14 flex-col items-center rounded-lg border border-black/15 bg-[#F4F2ED] p-1.5 text-center shadow-md">
              <span className="text-[6px] font-extrabold uppercase tracking-wider text-[#18181B]">
                Get your card
              </span>
              <div className="mt-0.5 rounded-xs bg-white p-0.5 text-[#18181B]">
                <QrCode className="h-5 w-5" />
              </div>
            </div>
            <div className="flex w-11 justify-between px-1">
              <span className="h-2 w-1 bg-[#29211E]" />
              <span className="h-2 w-1 bg-[#29211E]" />
            </div>
          </div>
        </div>

        {/* Cobblestone / Warm Sidewalk Strip + Walking Customer & Geofence Pulse */}
        <div className="relative border-t border-black/10 bg-[#CFC9BE] px-4 py-3">
          {/* Sidewalk Paving Lines */}
          <div className="pointer-events-none absolute inset-x-0 top-1.5 flex justify-around opacity-25">
            {Array.from({ length: 8 }).map((_, i) => (
              <span key={i} className="h-px w-5 bg-[#1C1917]" />
            ))}
          </div>

          {/* Walking Customer Entering Geofence Zone */}
          <div className="relative flex h-12 items-center justify-center">
            <motion.div
              animate={{ x: [-48, 48, -48] }}
              transition={{ duration: 6.5, repeat: Infinity, ease: "easeInOut" }}
              className="relative flex items-center gap-2"
            >
              {/* Stylized Pedestrian Character */}
              <motion.div
                animate={{ y: [0, -2, 0] }}
                transition={{ duration: 0.7, repeat: Infinity, ease: "easeInOut" }}
                className="flex items-center gap-1.5 rounded-full border border-black/10 bg-[#F4F2ED] px-2.5 py-1 shadow-md"
              >
                {/* Avatar Head & Jacket */}
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1C1917] text-[9px] font-bold text-[#A3E635]">
                  AS
                </span>
                <div className="text-left">
                  <p className="text-[10px] font-extrabold leading-none text-[#18181B]">
                    Walking past
                  </p>
                  <p className="mt-0.5 text-[8px] font-semibold text-[#52525B]">
                    Inside 100m zone
                  </p>
                </div>

                {/* Phone with Pulsing Geofence Radar Ring */}
                <div className="relative ml-1 flex h-6 w-6 items-center justify-center">
                  <motion.span
                    animate={{ scale: [0.7, 1.9], opacity: [0.75, 0] }}
                    transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut" }}
                    className="absolute inset-0 rounded-full border-2 border-[#65A30D]"
                  />
                  <span className="relative flex h-5 w-5 items-center justify-center rounded-md bg-[#A3E635] text-[#141413] shadow-2xs">
                    <Smartphone className="h-3 w-3" />
                  </span>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
}
