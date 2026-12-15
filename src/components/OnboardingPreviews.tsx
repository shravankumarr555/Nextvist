"use client";

import { useRef, type MouseEvent, type TouchEvent } from "react";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  Building2,
  Car,
  Check,
  Coffee,
  Flower2,
  Gift,
  Scissors,
  Shirt,
  Sparkles,
  Star,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { getContrastTextColor, normalizeHex } from "@/lib/colors";
import { getShopInitials, type StampIconKey } from "@/lib/onboarding-presets";
import { StorefrontWalkByScene } from "./StorefrontWalkByScene";

export function CategoryIcon({
  icon,
  className = "h-4 w-4",
}: {
  icon: StampIconKey;
  className?: string;
}) {
  switch (icon) {
    case "coffee":
      return <Coffee className={className} />;
    case "scissors":
      return <Scissors className={className} />;
    case "shirt":
      return <Shirt className={className} />;
    case "building":
      return <Building2 className={className} />;
    case "flower":
      return <Flower2 className={className} />;
    case "car":
      return <Car className={className} />;
    case "star":
      return <Star className={className} />;
    case "sparkles":
    default:
      return <Sparkles className={className} />;
  }
}

export function ScallopedMonogram({
  initials,
  accentColor,
  textColor,
}: {
  initials: string;
  accentColor: string;
  textColor: string;
}) {
  return (
    <div className="relative flex h-11 w-11 shrink-0 items-center justify-center">
      <svg
        viewBox="0 0 64 64"
        className="h-full w-full drop-shadow-sm"
        aria-hidden="true"
      >
        <path
          d="M32 2 L38 7 L46 5 L50 12 L58 14 L58 22 L63 29 L59 36 L61 44 L54 48 L52 56 L44 57 L38 62 L32 58 L26 62 L20 57 L12 56 L10 48 L3 44 L5 36 L1 29 L6 22 L6 14 L14 12 L18 5 L26 7 Z"
          fill={accentColor}
        />
      </svg>
      <span
        className="absolute text-xs font-extrabold tracking-tight"
        style={{ color: textColor }}
      >
        {initials}
      </span>
    </div>
  );
}

interface WalletWizardPreviewProps {
  shopName: string;
  brandColor: string;
  accentColor: string;
  logoUrl: string | null;
  icon: StampIconKey;
  stampsRequired: number;
  rewardTitle: string;
  memberName?: string;
  previewStamps?: number;
}

export function WalletWizardPreview({
  shopName,
  brandColor,
  accentColor,
  logoUrl,
  icon,
  stampsRequired,
  rewardTitle,
  memberName = "Ana Silva",
  previewStamps,
}: WalletWizardPreviewProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const glareX = useMotionValue(50);
  const glareY = useMotionValue(25);

  const spring = { stiffness: 220, damping: 24, mass: 0.6 };
  const smoothX = useSpring(mouseX, spring);
  const smoothY = useSpring(mouseY, spring);
  const smoothGlareX = useSpring(glareX, { stiffness: 200, damping: 28 });
  const smoothGlareY = useSpring(glareY, { stiffness: 200, damping: 28 });

  const rotateX = useTransform(smoothY, [-0.5, 0.5], [10, -10]);
  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-12, 12]);
  const glare = useMotionTemplate`radial-gradient(circle 240px at ${smoothGlareX}% ${smoothGlareY}%, rgba(255,255,255,0.22), transparent 70%)`;

  function updatePoint(clientX: number, clientY: number) {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const rx = (clientX - rect.left) / rect.width;
    const ry = (clientY - rect.top) / rect.height;
    mouseX.set(Math.max(-0.5, Math.min(0.5, rx - 0.5)));
    mouseY.set(Math.max(-0.5, Math.min(0.5, ry - 0.5)));
    glareX.set(Math.max(0, Math.min(100, rx * 100)));
    glareY.set(Math.max(0, Math.min(100, ry * 100)));
  }

  function handleMouseMove(e: MouseEvent<HTMLDivElement>) {
    updatePoint(e.clientX, e.clientY);
  }

  function handleTouchMove(e: TouchEvent<HTMLDivElement>) {
    const t = e.touches[0];
    if (t) updatePoint(t.clientX, t.clientY);
  }

  function resetTilt() {
    mouseX.set(0);
    mouseY.set(0);
    glareX.set(50);
    glareY.set(25);
  }

  const bg = normalizeHex(brandColor, "#4A044E");
  const fg = getContrastTextColor(bg);
  const isDarkText = fg === "#111827";
  const muted = isDarkText ? "rgba(17,24,39,0.65)" : "rgba(255,255,255,0.72)";
  const border = isDarkText ? "rgba(17,24,39,0.16)" : "rgba(255,255,255,0.2)";
  const surface = isDarkText ? "rgba(17,24,39,0.08)" : "rgba(255,255,255,0.12)";

  const total = Math.max(2, Math.min(20, stampsRequired || 8));
  const previewFilled =
    typeof previewStamps === "number"
      ? Math.max(0, Math.min(total, previewStamps))
      : Math.min(4, Math.max(2, Math.floor(total / 2)));
  const toGo = Math.max(0, total - previewFilled);
  const initials = getShopInitials(shopName);
  const badgeTextColor = getContrastTextColor(accentColor);

  const colsClass =
    total <= 5
      ? "grid-cols-5"
      : total <= 8
      ? "grid-cols-4"
      : total <= 10
      ? "grid-cols-5"
      : "grid-cols-6";

  return (
    <div
      className="mx-auto w-full max-w-[340px] select-none"
      style={{ perspective: "1200px" }}
    >
      <motion.div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onTouchMove={handleTouchMove}
        onMouseLeave={resetTilt}
        onTouchEnd={resetTilt}
        style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
        className="relative overflow-hidden rounded-3xl border border-black/15 p-5 shadow-[0_24px_60px_-18px_rgba(28,25,23,0.42)] transition-colors duration-300"
      >
        <div
          className="absolute inset-0 transition-colors duration-300"
          style={{ backgroundColor: bg }}
        />
        <motion.div
          className="pointer-events-none absolute inset-0 z-10"
          style={{ background: glare }}
        />

        <div className="relative z-20" style={{ color: fg }}>
          {/* Header */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoUrl}
                  alt={shopName}
                  className="h-11 w-11 shrink-0 rounded-full bg-white object-cover shadow-sm ring-2 ring-white/30"
                />
              ) : (
                <ScallopedMonogram
                  initials={initials}
                  accentColor={accentColor}
                  textColor={badgeTextColor}
                />
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-bold tracking-tight">
                  {shopName || "NextVisit Shop"}
                </p>
                <p
                  className="text-[10px] font-semibold uppercase tracking-widest"
                  style={{ color: muted }}
                >
                  Apple &amp; Google Wallet
                </p>
              </div>
            </div>

            <div className="shrink-0 text-right">
              <p
                className="text-[9px] font-bold uppercase tracking-widest"
                style={{ color: muted }}
              >
                STAMPS
              </p>
              <p className="font-mono text-sm font-extrabold">
                {previewFilled}/{total}
              </p>
            </div>
          </div>

          {/* Stamp Grid */}
          <div
            className="mt-4 rounded-2xl p-3"
            style={{ backgroundColor: surface, border: `1px solid ${border}` }}
          >
            <div className={`grid ${colsClass} gap-2 place-items-center`}>
              {Array.from({ length: total }).map((_, idx) => {
                const filled = idx < previewFilled;
                const isLast = idx === total - 1;
                return (
                  <div
                    key={idx}
                    className="flex aspect-square w-full max-w-[36px] items-center justify-center rounded-full transition-all duration-300"
                    style={
                      filled
                        ? {
                            backgroundColor: accentColor,
                            color: badgeTextColor,
                            boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
                          }
                        : {
                            border: `1.5px dashed ${border}`,
                            color: muted,
                          }
                    }
                  >
                    {filled ? (
                      <Check className="h-3.5 w-3.5 stroke-[2.75]" />
                    ) : isLast ? (
                      <Gift className="h-3.5 w-3.5 opacity-90" />
                    ) : (
                      <CategoryIcon icon={icon} className="h-3.5 w-3.5 opacity-75" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Reward / To Go / Member */}
          <div className="mt-4 grid grid-cols-3 gap-2 text-left">
            <div className="min-w-0">
              <p
                className="text-[9px] font-bold uppercase tracking-widest"
                style={{ color: muted }}
              >
                REWARD
              </p>
              <p className="mt-0.5 truncate text-xs font-semibold">
                {rewardTitle || "Free reward"}
              </p>
            </div>

            <div className="text-center">
              <p
                className="text-[9px] font-bold uppercase tracking-widest"
                style={{ color: muted }}
              >
                TO GO
              </p>
              <p className="mt-0.5 font-mono text-xs font-semibold">
                {toGo} more
              </p>
            </div>

            <div className="min-w-0 text-right">
              <p
                className="text-[9px] font-bold uppercase tracking-widest"
                style={{ color: muted }}
              >
                MEMBER
              </p>
              <p className="mt-0.5 truncate text-xs font-medium">
                {memberName}
              </p>
            </div>
          </div>

          {/* QR Pill */}
          <div className="mt-4 flex flex-col items-center justify-center rounded-2xl bg-white px-4 py-2.5 text-zinc-900 shadow-inner">
            <QRCodeSVG
              value={`nextvisit://preview/${initials}`}
              size={64}
              level="M"
              bgColor="#FFFFFF"
              fgColor="#09090B"
            />
            <span className="mt-1 font-mono text-[10px] font-bold tracking-[0.2em] text-zinc-700">
              {initials}48NV
            </span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

interface StorefrontWalkByPreviewProps {
  shopName: string;
  brandColor: string;
  accentColor: string;
  logoUrl?: string | null;
  address: string;
  walkByMessage: string;
}

export function StorefrontWalkByPreview({
  shopName,
  brandColor,
  accentColor,
  logoUrl = null,
  address,
  walkByMessage,
}: StorefrontWalkByPreviewProps) {
  return (
    <StorefrontWalkByScene
      shopName={shopName}
      brandColor={brandColor}
      accentColor={accentColor}
      logoUrl={logoUrl}
      address={address}
      walkByMessage={walkByMessage}
    />
  );
}
