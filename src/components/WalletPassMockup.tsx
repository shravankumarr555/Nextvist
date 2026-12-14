"use client";

import { Check, Gift } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { getContrastTextColor, normalizeHex } from "@/lib/colors";

interface WalletPassMockupProps {
  shopName: string;
  brandColor: string;
  textColorMode?: "auto" | "light" | "dark";
  logoUrl?: string | null;
  stampsRequired: number;
  currentStamps: number;
  rewardTitle: string;
  memberName?: string;
  memberCode?: string;
  qrValue?: string;
  walletPlatform?: "apple" | "google";
  compact?: boolean;
}

export function WalletPassMockup({
  shopName,
  brandColor,
  textColorMode = "auto",
  logoUrl,
  stampsRequired,
  currentStamps,
  rewardTitle,
  memberName = "Alex Rivera",
  memberCode = "Q7K2ZD",
  qrValue,
  walletPlatform = "apple",
  compact = false,
}: WalletPassMockupProps) {
  const bg = normalizeHex(brandColor);
  const fg = getContrastTextColor(bg, textColorMode);
  const isDarkText = fg === "#111827";

  const clampedTotal = Math.max(1, Math.min(20, stampsRequired || 8));
  const clampedCurrent = Math.max(0, Math.min(clampedTotal, currentStamps || 0));
  const rewardReady = clampedCurrent >= clampedTotal;

  const mutedText = isDarkText ? "rgba(17, 24, 39, 0.65)" : "rgba(255, 255, 255, 0.72)";
  const subtleBorder = isDarkText ? "rgba(17, 24, 39, 0.16)" : "rgba(255, 255, 255, 0.22)";
  const subtleSurface = isDarkText ? "rgba(17, 24, 39, 0.07)" : "rgba(255, 255, 255, 0.14)";
  const stampFillBg = isDarkText ? "#111827" : "#FFFFFF";
  const stampFillFg = isDarkText ? "#FFFFFF" : bg;

  const initials = (shopName || "NV")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("") || "NV";

  const gridColsClass =
    clampedTotal <= 5
      ? "grid-cols-5"
      : clampedTotal <= 8
      ? "grid-cols-4"
      : clampedTotal <= 10
      ? "grid-cols-5"
      : "grid-cols-6";

  return (
    <div
      className={`relative w-full overflow-hidden rounded-3xl transition-all duration-300 ${
        compact ? "p-5" : "p-6"
      } shadow-[0_24px_60px_-18px_rgba(0,0,0,0.28)] ring-1 ring-black/10`}
      style={{ backgroundColor: bg, color: fg }}
    >
      {/* Subtle Apple/Google top reflection */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-24 opacity-25"
        style={{
          background:
            "linear-gradient(180deg, rgba(255,255,255,0.35) 0%, rgba(255,255,255,0) 100%)",
        }}
      />

      {/* Header Row */}
      <div className="relative flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoUrl}
              alt={`${shopName} logo`}
              className="h-10 w-10 shrink-0 rounded-xl bg-white object-cover shadow-sm ring-1 ring-black/10"
            />
          ) : (
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold tracking-wider"
              style={{
                backgroundColor: subtleSurface,
                border: `1px solid ${subtleBorder}`,
              }}
            >
              {initials}
            </div>
          )}

          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight">
              {shopName || "NextVisit"}
            </p>
            <p
              className="text-[11px] font-medium uppercase tracking-widest"
              style={{ color: mutedText }}
            >
              {walletPlatform === "apple" ? "Apple Wallet" : "Google Wallet"}
            </p>
          </div>
        </div>

        <div className="shrink-0 text-right">
          <p
            className="text-[10px] font-semibold uppercase tracking-widest"
            style={{ color: mutedText }}
          >
            Stamps
          </p>
          <p className="font-mono text-base font-bold leading-tight">
            {clampedCurrent}/{clampedTotal}
          </p>
        </div>
      </div>

      {/* Stamp Circle Strip */}
      <div
        className={`relative mt-5 rounded-2xl ${compact ? "p-3.5" : "p-4"}`}
        style={{
          backgroundColor: subtleSurface,
          border: `1px solid ${subtleBorder}`,
        }}
      >
        <div className={`grid ${gridColsClass} gap-2.5 place-items-center`}>
          {Array.from({ length: clampedTotal }).map((_, idx) => {
            const isStamped = idx < clampedCurrent;
            const isLastRewardSlot = idx === clampedTotal - 1;
            return (
              <div
                key={idx}
                className="flex aspect-square w-full max-w-[40px] items-center justify-center rounded-full transition-all duration-300"
                style={
                  isStamped
                    ? {
                        backgroundColor: stampFillBg,
                        color: stampFillFg,
                        boxShadow: "0 2px 8px rgba(0,0,0,0.12)",
                      }
                    : {
                        border: `1.5px dashed ${subtleBorder}`,
                        color: mutedText,
                      }
                }
              >
                {isStamped ? (
                  <Check className="h-4 w-4 stroke-[2.75]" />
                ) : isLastRewardSlot ? (
                  <Gift className="h-3.5 w-3.5 opacity-80" />
                ) : (
                  <span className="text-[10px] font-medium opacity-70">
                    {idx + 1}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Reward & Member Metadata */}
      <div className="relative mt-4 grid grid-cols-2 gap-3 text-left">
        <div>
          <p
            className="text-[10px] font-semibold uppercase tracking-widest"
            style={{ color: mutedText }}
          >
            {rewardReady ? "Reward unlocked" : "Next reward"}
          </p>
          <p className="mt-0.5 truncate text-sm font-semibold">
            {rewardTitle || "Free Coffee"}
          </p>
        </div>

        <div className="text-right">
          <p
            className="text-[10px] font-semibold uppercase tracking-widest"
            style={{ color: mutedText }}
          >
            Member
          </p>
          <p className="mt-0.5 truncate text-sm font-medium">{memberName}</p>
        </div>
      </div>

      {/* Pass Barcode Pill */}
      <div className="relative mt-5 flex flex-col items-center justify-center rounded-2xl bg-white px-4 py-3 text-zinc-900 shadow-inner">
        <QRCodeSVG
          value={qrValue || `nextvisit://pass/${memberCode}`}
          size={compact ? 72 : 96}
          level="M"
          bgColor="#FFFFFF"
          fgColor="#09090B"
        />
        <span className="mt-2 font-mono text-[11px] font-semibold tracking-[0.22em] text-zinc-700">
          {memberCode}
        </span>
      </div>
    </div>
  );
}
