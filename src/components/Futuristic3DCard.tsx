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
import { Bell, Check, Gift, QrCode, Smartphone, Sparkles, Wallet } from "lucide-react";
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
  /** Hero obsidian-emerald glass style vs custom brand color */
  theme?: "obsidian" | "custom";
  /** Optional simulated scan trigger handler & state */
  onSimulateScan?: () => void;
  showSimulateButton?: boolean;
  notificationText?: string | null;
  lastAnimatedIndex?: number | null;
}

export function Futuristic3DCard({
  shopName = "NextVisit",
  brandColor = "#0B1220",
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

  // Normalized pointer coordinates (-0.5 to 0.5)
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  // Glare coordinates in percentage (0 to 100)
  const glareX = useMotionValue(50);
  const glareY = useMotionValue(30);

  const springConfig = { stiffness: 220, damping: 24, mass: 0.6 };
  const smoothX = useSpring(mouseX, springConfig);
  const smoothY = useSpring(mouseY, springConfig);
  const smoothGlareX = useSpring(glareX, { stiffness: 200, damping: 28 });
  const smoothGlareY = useSpring(glareY, { stiffness: 200, damping: 28 });

  const rotateX = useTransform(smoothY, [-0.5, 0.5], [14, -14]);
  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-16, 16]);

  const glareBackground = useMotionTemplate`radial-gradient(circle 280px at ${smoothGlareX}% ${smoothGlareY}%, rgba(255, 255, 255, 0.24), rgba(6, 182, 212, 0.12) 38%, transparent 72%)`;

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
  const clampedCurrent = Math.max(0, Math.min(clampedTotal, currentStamps || 0));
  const rewardReady = clampedCurrent >= clampedTotal;

  const isObsidian = theme === "obsidian";
  const normalizedBg = normalizeHex(brandColor, "#0B1220");
  const fg = isObsidian
    ? "#FFFFFF"
    : getContrastTextColor(normalizedBg, textColorMode);
  const isDarkText = !isObsidian && fg === "#111827";

  const mutedText = isDarkText
    ? "rgba(17, 24, 39, 0.65)"
    : "rgba(226, 232, 240, 0.72)";
  const subtleBorder = isDarkText
    ? "rgba(17, 24, 39, 0.16)"
    : "rgba(255, 255, 255, 0.18)";
  const subtleSurface = isDarkText
    ? "rgba(17, 24, 39, 0.08)"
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
      {/* Ambient backdrop glow behind card */}
      <div className="pointer-events-none absolute -inset-6 rounded-[3rem] bg-gradient-to-tr from-indigo-500/25 via-cyan-400/20 to-emerald-400/25 blur-2xl" />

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
              className="pointer-events-none absolute -top-6 left-3 right-3 z-30 flex items-center gap-3 rounded-2xl border border-white/20 bg-slate-950/90 px-3.5 py-2.5 text-left text-white shadow-[0_18px_40px_rgba(0,0,0,0.55)] backdrop-blur-xl sm:-left-6 sm:right-6"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-400 text-slate-950">
                <Bell className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                  Lock Screen Push
                </p>
                <p className="truncate text-xs font-medium text-white">
                  {notificationText}
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Orbiting Zero-Gravity Wallet & QR Chip (translateZ 30px) */}
        <motion.div
          animate={{ y: [-6, 6, -6] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
          style={{ transform: "translateZ(30px)" }}
          className="pointer-events-none absolute -right-3 top-14 z-20 hidden items-center gap-1.5 rounded-2xl border border-white/20 bg-slate-900/90 px-3 py-2 text-[11px] font-semibold text-white shadow-xl backdrop-blur-xl sm:flex"
        >
          <QrCode className="h-3.5 w-3.5 text-cyan-400" />
          <Smartphone className="h-3.5 w-3.5 text-indigo-300" />
          <Wallet className="h-3.5 w-3.5 text-emerald-400" />
        </motion.div>

        {/* Base 3D Metallic Card Surface */}
        <div
          className="relative overflow-hidden rounded-3xl p-6 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.75)] ring-1 ring-white/20 transition-colors duration-300"
          style={{
            background: isObsidian
              ? "linear-gradient(145deg, #0B1220 0%, #0A192F 48%, #064E3B 100%)"
              : normalizedBg,
            color: fg,
            transformStyle: "preserve-3d",
          }}
        >
          {/* Metallic Rim Sheen */}
          <div className="pointer-events-none absolute inset-0 rounded-3xl ring-1 ring-inset ring-white/15" />

          {/* Dynamic Cursor Holographic Glare */}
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
                  className="h-10 w-10 shrink-0 rounded-xl bg-white object-cover shadow-md ring-1 ring-white/25"
                />
              ) : (
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold tracking-wider"
                  style={{
                    background: isObsidian
                      ? "linear-gradient(135deg, rgba(99,102,241,0.35), rgba(16,185,129,0.35))"
                      : subtleSurface,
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
              <p className="font-mono text-base font-bold leading-tight">
                {clampedCurrent}/{clampedTotal}
              </p>
            </div>
          </div>

          {/* Floating Foreground Layer: Interactive Stamp Grid (translateZ 40px) */}
          <div
            className="relative z-20 mt-5 rounded-2xl p-4 backdrop-blur-md"
            style={{
              backgroundColor: subtleSurface,
              border: `1px solid ${subtleBorder}`,
              transform: "translateZ(40px)",
              boxShadow: "0 14px 30px -12px rgba(0,0,0,0.45)",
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
                              "0 0 0px rgba(16,185,129,0)",
                              "0 0 24px rgba(16,185,129,0.95)",
                              "0 0 12px rgba(16,185,129,0.45)",
                            ],
                          }
                        : { scale: 1 }
                    }
                    transition={{ duration: 0.45 }}
                    className="flex aspect-square w-full max-w-[40px] items-center justify-center rounded-full transition-colors duration-300"
                    style={
                      isStamped
                        ? isObsidian
                          ? {
                              background:
                                "linear-gradient(135deg, #10B981 0%, #06B6D4 100%)",
                              color: "#06080F",
                              boxShadow: "0 0 16px rgba(16, 185, 129, 0.45)",
                            }
                          : {
                              backgroundColor: isDarkText ? "#111827" : "#FFFFFF",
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
            className="relative z-20 mt-5 flex flex-col items-center justify-center rounded-2xl bg-white px-4 py-3 text-zinc-900 shadow-lg"
            style={{ transform: "translateZ(32px)" }}
          >
            <QRCodeSVG
              value={`nextvisit://pass/${memberCode}`}
              size={84}
              level="M"
              bgColor="#FFFFFF"
              fgColor="#09090B"
            />
            <span className="mt-1.5 font-mono text-[11px] font-semibold tracking-[0.22em] text-zinc-700">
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
            className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-200 shadow-[0_0_24px_rgba(16,185,129,0.22)] backdrop-blur-md transition-all hover:border-emerald-300/60 hover:bg-emerald-500/25 active:scale-95"
          >
            <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
            Simulate Scan (+1 Stamp)
          </button>
        </div>
      )}
    </div>
  );
}
