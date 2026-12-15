"use client";

import { useRef, type MouseEvent, type TouchEvent } from "react";
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  Bell,
  Check,
  Gift,
  QrCode,
  Smartphone,
  Sparkles,
  Wallet,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { getContrastTextColor, normalizeHex } from "@/lib/colors";

interface Futuristic3DCardProps {
  shopName?: string;
  brandColor?: string;
  textColorMode?: "auto" | "light" | "dark";
  logoUrl?: string | null;
  stampsRequired?: number;
  currentStamps?: number;
  rewardTitle?: string;
  memberName?: string;
  memberCode?: string;
  walletPlatform?: "apple" | "google";
  /** Hero rich espresso charcoal style vs custom brand color */
  theme?: "obsidian" | "custom";
  onSimulateScan?: () => void;
  showSimulateButton?: boolean;
  notificationText?: string | null;
  lastAnimatedIndex?: number | null;
}

export function Futuristic3DCard({
  shopName = "NextVisit",
  brandColor = "#1C1917",
  textColorMode = "auto",
  logoUrl = null,
  stampsRequired = 8,
  currentStamps = 5,
  rewardTitle = "Free Coffee",
  memberName = "Alex Rivera",
  memberCode = "Q7K2ZD",
  walletPlatform = "apple",
  theme = "obsidian",
  onSimulateScan,
  showSimulateButton = false,
  notificationText = null,
  lastAnimatedIndex = null,
}: Futuristic3DCardProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const glareX = useMotionValue(50);
  const glareY = useMotionValue(30);

  const springConfig = { stiffness: 220, damping: 24, mass: 0.6 };
  const smoothX = useSpring(mouseX, springConfig);
  const smoothY = useSpring(mouseY, springConfig);
  const smoothGlareX = useSpring(glareX, { stiffness: 200, damping: 28 });
  const smoothGlareY = useSpring(glareY, { stiffness: 200, damping: 28 });

  const rotateX = useTransform(smoothY, [-0.5, 0.5], [12, -12]);
  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-14, 14]);

  const glareBackground = useMotionTemplate`radial-gradient(circle 280px at ${smoothGlareX}% ${smoothGlareY}%, rgba(255, 255, 255, 0.22), rgba(163, 230, 53, 0.1) 38%, transparent 72%)`;

  function updateTiltFromPoint(clientX: number, clientY: number) {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const relX = (clientX - rect.left) / rect.width;
    const relY = (clientY - rect.top) / rect.height;
    mouseX.set(Math.max(-0.5, Math.min(0.5, relX - 0.5)));
    mouseY.set(Math.max(-0.5, Math.min(0.5, relY - 0.5)));
    glareX.set(Math.max(0, Math.min(100, relX * 100)));
    glareY.set(Math.max(0, Math.min(100, relY * 100)));
  }

  function handleMouseMove(e: MouseEvent<HTMLDivElement>) {
    updateTiltFromPoint(e.clientX, e.clientY);
  }

  function handleTouchMove(e: TouchEvent<HTMLDivElement>) {
    const touch = e.touches[0];
    if (touch) {
      updateTiltFromPoint(touch.clientX, touch.clientY);
    }
  }

  function handleResetTilt() {
    mouseX.set(0);
    mouseY.set(0);
    glareX.set(50);
    glareY.set(30);
  }

  const clampedTotal = Math.max(1, Math.min(20, stampsRequired || 8));
  const clampedCurrent = Math.max(
    0,
    Math.min(clampedTotal, currentStamps || 0)
  );
  const rewardReady = clampedCurrent >= clampedTotal;

  const isEspresso = theme === "obsidian";
  const normalizedBg = normalizeHex(brandColor, "#1C1917");
  const fg = isEspresso
    ? "#F4F2ED"
    : getContrastTextColor(normalizedBg, textColorMode);
  const isDarkText = !isEspresso && fg === "#111827";

  const mutedText = isDarkText
    ? "rgba(24, 24, 27, 0.65)"
    : "rgba(244, 242, 237, 0.72)";
  const subtleBorder = isDarkText
    ? "rgba(24, 24, 27, 0.14)"
    : "rgba(244, 242, 237, 0.16)";
  const subtleSurface = isDarkText
    ? "rgba(24, 24, 27, 0.06)"
    : "rgba(255, 255, 255, 0.07)";

  const initials =
    (shopName || "NV")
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
      className="relative mx-auto w-full max-w-[370px] select-none py-4"
      style={{ perspective: "1200px" }}
    >
      {/* Subtle Warm Paper Backdrop Glow */}
      <div className="pointer-events-none absolute -inset-4 rounded-[3rem] bg-gradient-to-tr from-[#A3E635]/20 via-[#F4F2ED]/60 to-[#D97706]/15 blur-2xl" />

      <motion.div
        ref={containerRef}
        onMouseMove={handleMouseMove}
        onTouchMove={handleTouchMove}
        onMouseLeave={handleResetTilt}
        onTouchEnd={handleResetTilt}
        style={{
          rotateX,
          rotateY,
          transformStyle: "preserve-3d",
        }}
        className="relative cursor-grab active:cursor-grabbing"
      >
        {/* Floating Lock-Screen Notification Pill (translateZ 60px) */}
        <AnimatePresence>
          {notificationText && (
            <motion.div
              key={notificationText}
              initial={{ opacity: 0, y: -14, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.94 }}
              transition={{ type: "spring", stiffness: 320, damping: 24 }}
              style={{ transform: "translateZ(60px)" }}
              className="pointer-events-none absolute -top-6 left-3 right-3 z-30 flex items-center gap-3 rounded-2xl border border-black/15 bg-[#1C1917]/95 px-3.5 py-2.5 text-left text-[#F4F2ED] shadow-[0_18px_40px_rgba(28,25,23,0.45)] backdrop-blur-xl sm:-left-6 sm:right-6"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#A3E635] text-[#141413]">
                <Bell className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#A3E635]">
                  Lock Screen Push
                </p>
                <p className="truncate text-xs font-medium text-white">
                  {notificationText}
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Orbiting Zero-Gravity Wallet & QR Chip */}
        <motion.div
          animate={{ y: [-5, 5, -5] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
          style={{ transform: "translateZ(30px)" }}
          className="pointer-events-none absolute -right-3 top-14 z-20 hidden items-center gap-1.5 rounded-2xl border border-black/15 bg-[#F4F2ED]/95 px-3 py-2 text-[11px] font-semibold text-[#18181B] shadow-lg backdrop-blur-xl sm:flex"
        >
          <QrCode className="h-3.5 w-3.5 text-[#1C1917]" />
          <Smartphone className="h-3.5 w-3.5 text-[#52525B]" />
          <Wallet className="h-3.5 w-3.5 text-[#4D7C0F]" />
        </motion.div>

        {/* Base 3D Espresso/Brand Card Surface */}
        <div
          className="relative overflow-hidden rounded-3xl border border-black/15 p-6 shadow-[0_26px_70px_-20px_rgba(28,25,23,0.45)] transition-colors duration-300"
          style={{
            background: isEspresso
              ? "linear-gradient(155deg, #29211E 0%, #1C1917 65%, #141413 100%)"
              : normalizedBg,
            color: fg,
            transformStyle: "preserve-3d",
          }}
        >
          <div className="pointer-events-none absolute inset-0 rounded-3xl ring-1 ring-inset ring-white/10" />

          <motion.div
            className="pointer-events-none absolute inset-0 z-10 mix-blend-screen"
            style={{ background: glareBackground }}
          />

          {/* Header Row */}
          <div
            className="relative z-10 flex items-center justify-between gap-3"
            style={{ transform: "translateZ(20px)" }}
          >
            <div className="flex min-w-0 items-center gap-3">
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoUrl}
                  alt={`${shopName} logo`}
                  className="h-10 w-10 shrink-0 rounded-full bg-white object-cover shadow-md ring-2 ring-white/25"
                />
              ) : (
                <div className="relative flex h-10 w-10 shrink-0 items-center justify-center">
                  <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
                    <path
                      d="M32 2 L38 7 L46 5 L50 12 L58 14 L58 22 L63 29 L59 36 L61 44 L54 48 L52 56 L44 57 L38 62 L32 58 L26 62 L20 57 L12 56 L10 48 L3 44 L5 36 L1 29 L6 22 L6 14 L14 12 L18 5 L26 7 Z"
                      fill={isEspresso ? "#A3E635" : isDarkText ? "#1C1917" : "#F4F2ED"}
                    />
                  </svg>
                  <span
                    className="absolute text-[11px] font-extrabold tracking-tight"
                    style={{
                      color: isEspresso
                        ? "#141413"
                        : isDarkText
                        ? "#F4F2ED"
                        : "#18181B",
                    }}
                  >
                    {initials}
                  </span>
                </div>
              )}

              <div className="min-w-0">
                <p className="truncate text-sm font-bold tracking-tight">
                  {shopName || "NextVisit"}
                </p>
                <p
                  className="text-[10px] font-semibold uppercase tracking-widest"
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
              <p className="font-mono text-base font-extrabold leading-tight">
                {clampedCurrent}/{clampedTotal}
              </p>
            </div>
          </div>

          {/* Interactive Stamp Grid */}
          <div
            className="relative z-20 mt-5 rounded-2xl p-4 backdrop-blur-md"
            style={{
              backgroundColor: subtleSurface,
              border: `1px solid ${subtleBorder}`,
              transform: "translateZ(40px)",
              boxShadow: "0 14px 30px -12px rgba(0,0,0,0.35)",
            }}
          >
            <div className={`grid ${gridColsClass} gap-2.5 place-items-center`}>
              {Array.from({ length: clampedTotal }).map((_, idx) => {
                const isStamped = idx < clampedCurrent;
                const isLastRewardSlot = idx === clampedTotal - 1;
                const isNewlyStamped = lastAnimatedIndex === idx;

                return (
                  <motion.div
                    key={idx}
                    initial={false}
                    animate={
                      isNewlyStamped
                        ? {
                            scale: [1, 1.32, 1],
                            boxShadow: [
                              "0 0 0px rgba(163,230,53,0)",
                              "0 0 24px rgba(163,230,53,0.95)",
                              "0 0 12px rgba(163,230,53,0.45)",
                            ],
                          }
                        : { scale: 1 }
                    }
                    transition={{ duration: 0.45 }}
                    className="flex aspect-square w-full max-w-[40px] items-center justify-center rounded-full transition-colors duration-300"
                    style={
                      isStamped
                        ? isEspresso
                          ? {
                              backgroundColor: "#A3E635",
                              color: "#141413",
                              boxShadow: "0 2px 10px rgba(163, 230, 53, 0.35)",
                            }
                          : {
                              backgroundColor: isDarkText ? "#1C1917" : "#FFFFFF",
                              color: isDarkText ? "#FFFFFF" : normalizedBg,
                              boxShadow: "0 2px 10px rgba(0,0,0,0.18)",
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
                      <Gift className="h-3.5 w-3.5 opacity-85" />
                    ) : (
                      <span className="text-[10px] font-medium opacity-75">
                        {idx + 1}
                      </span>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </div>

          {/* Reward & Member Metadata */}
          <div
            className="relative z-10 mt-4 grid grid-cols-2 gap-3 text-left"
            style={{ transform: "translateZ(24px)" }}
          >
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

          {/* Pass QR Pill */}
          <div
            className="relative z-20 mt-5 flex flex-col items-center justify-center rounded-2xl bg-[#F4F2ED] px-4 py-3 text-[#18181B] shadow-lg"
            style={{ transform: "translateZ(32px)" }}
          >
            <QRCodeSVG
              value={`nextvisit://pass/${memberCode}`}
              size={84}
              level="M"
              bgColor="#F4F2ED"
              fgColor="#18181B"
            />
            <span className="mt-1.5 font-mono text-[11px] font-semibold tracking-[0.22em] text-[#52525B]">
              {memberCode}
            </span>
          </div>
        </div>
      </motion.div>

      {/* Optional Interactive Simulate Button under Card */}
      {showSimulateButton && onSimulateScan && (
        <div className="relative z-20 mt-5 flex justify-center">
          <button
            type="button"
            onClick={onSimulateScan}
            className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-[#F4F2ED] px-4 py-2 text-xs font-extrabold text-[#18181B] shadow-xs transition-all hover:bg-white active:scale-95"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#4D7C0F]" />
            Simulate Scan (+1 Stamp)
          </button>
        </div>
      )}
    </div>
  );
}
