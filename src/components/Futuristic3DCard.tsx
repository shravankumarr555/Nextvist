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
  qrValue?: string;
  walletPlatform?: "apple" | "google";
  /** Hero Deep Navy style vs custom shop brand color */
  theme?: "obsidian" | "custom";
  onSimulateScan?: () => void;
  showSimulateButton?: boolean;
  notificationText?: string | null;
  lastAnimatedIndex?: number | null;
}

export function Futuristic3DCard({
  shopName = "NextVisit",
  brandColor = "#14213D",
  textColorMode = "auto",
  logoUrl = null,
  stampsRequired = 8,
  currentStamps = 5,
  rewardTitle = "Free Coffee",
  memberName = "Alex Rivera",
  memberCode = "Q7K2ZD",
  qrValue,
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

  const glareBackground = useMotionTemplate`radial-gradient(circle 280px at ${smoothGlareX}% ${smoothGlareY}%, rgba(255, 255, 255, 0.24), rgba(255, 107, 91, 0.14) 40%, transparent 74%)`;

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

  const isNavyHero = theme === "obsidian";
  const normalizedBg = normalizeHex(brandColor, "#14213D");
  const fg = isNavyHero
    ? "#FFFFFF"
    : getContrastTextColor(normalizedBg, textColorMode);
  const isDarkText = !isNavyHero && fg === "#111827";

  const mutedText = isDarkText
    ? "rgba(20, 33, 61, 0.65)"
    : "rgba(255, 255, 255, 0.72)";
  const subtleBorder = isDarkText
    ? "rgba(20, 33, 61, 0.16)"
    : "rgba(255, 255, 255, 0.18)";
  const subtleSurface = isDarkText
    ? "rgba(20, 33, 61, 0.06)"
    : "rgba(255, 255, 255, 0.08)";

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
      {/* Subtle Cream & Coral Backdrop Glow */}
      <div className="pointer-events-none absolute -inset-4 rounded-[3rem] bg-gradient-to-tr from-[#FF6B5B]/25 via-[#FFFFFF]/70 to-[#14213D]/15 blur-2xl" />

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
              className="pointer-events-none absolute -top-6 left-3 right-3 z-30 flex items-center gap-3 rounded-2xl border border-white/15 bg-[#14213D]/95 px-3.5 py-2.5 text-left text-white shadow-[0_18px_40px_rgba(20,33,61,0.45)] backdrop-blur-xl sm:-left-6 sm:right-6"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FF6B5B] text-white shadow-xs">
                <Bell className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#FF6B5B]">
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
          className="pointer-events-none absolute -right-3 top-14 z-20 hidden items-center gap-1.5 rounded-2xl border border-[#14213D]/15 bg-white/95 px-3 py-2 text-[11px] font-semibold text-[#14213D] shadow-lg backdrop-blur-xl sm:flex"
        >
          <QrCode className="h-3.5 w-3.5 text-[#14213D]" />
          <Smartphone className="h-3.5 w-3.5 text-[#6C7A89]" />
          <Wallet className="h-3.5 w-3.5 text-[#FF6B5B]" />
        </motion.div>

        {/* Base 3D Deep Navy / Brand Card Surface */}
        <div
          className="relative overflow-hidden rounded-3xl border border-white/15 p-6 shadow-[0_28px_72px_-18px_rgba(20,33,61,0.5)] transition-colors duration-300"
          style={{
            background: isNavyHero
              ? "linear-gradient(155deg, #1E325C 0%, #14213D 62%, #0D172B 100%)"
              : normalizedBg,
            color: fg,
            transformStyle: "preserve-3d",
          }}
        >
          {/* Subtle Gold / Coral Geometric Line Motifs */}
          <svg
            aria-hidden="true"
            viewBox="0 0 360 440"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-20"
          >
            <circle
              cx="315"
              cy="45"
              r="95"
              fill="none"
              stroke="#FF6B5B"
              strokeWidth="1.2"
            />
            <circle
              cx="315"
              cy="45"
              r="65"
              fill="none"
              stroke="#F5C469"
              strokeWidth="0.9"
            />
            <path
              d="M-20 350 Q 150 280 380 385"
              fill="none"
              stroke="#F5C469"
              strokeWidth="1"
            />
          </svg>

          <div className="pointer-events-none absolute inset-0 rounded-3xl ring-1 ring-inset ring-white/15" />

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
                  className="h-10 w-10 shrink-0 rounded-full bg-white object-cover shadow-md ring-2 ring-white/30"
                />
              ) : (
                <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FF6B5B] text-white shadow-md ring-2 ring-white/20">
                  <span className="text-[11px] font-extrabold tracking-tight">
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

          {/* Interactive 3D Coral Stamp Grid */}
          <div
            className="relative z-20 mt-5 rounded-2xl p-4 backdrop-blur-md"
            style={{
              backgroundColor: subtleSurface,
              border: `1px solid ${subtleBorder}`,
              transform: "translateZ(42px)",
              boxShadow: "0 14px 30px -12px rgba(0,0,0,0.4)",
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
                            scale: [0.65, 1.32, 1],
                            boxShadow: [
                              "0 0 0px rgba(255,107,91,0)",
                              "0 0 26px rgba(255,107,91,0.95)",
                              "0 4px 14px rgba(255,107,91,0.5)",
                            ],
                          }
                        : { scale: 1 }
                    }
                    transition={{ type: "spring", stiffness: 360, damping: 18 }}
                    className="flex aspect-square w-full max-w-[40px] items-center justify-center rounded-full transition-colors duration-300"
                    style={
                      isStamped
                        ? {
                            backgroundColor: "#FF6B5B",
                            color: "#FFFFFF",
                            boxShadow:
                              "0 3px 0 #C94638, 0 6px 14px rgba(255, 107, 91, 0.45)",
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
                      <Gift className="h-3.5 w-3.5 opacity-90" />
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
            className="relative z-20 mt-5 flex flex-col items-center justify-center rounded-2xl bg-white px-4 py-3 text-[#14213D] shadow-lg"
            style={{ transform: "translateZ(32px)" }}
          >
            <QRCodeSVG
              value={qrValue || `nextvisit://pass/${memberCode}`}
              size={84}
              level="M"
              bgColor="#FFFFFF"
              fgColor="#14213D"
            />
            <span className="mt-1.5 font-mono text-[11px] font-semibold tracking-[0.22em] text-[#6C7A89]">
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
            className="inline-flex items-center gap-2 rounded-full border border-[#14213D]/15 bg-white px-4 py-2 text-xs font-extrabold text-[#14213D] shadow-xs transition-all hover:bg-[#F4EDED] active:scale-95"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#FF6B5B]" />
            Simulate Scan (+1 Stamp)
          </button>
        </div>
      )}
    </div>
  );
}
