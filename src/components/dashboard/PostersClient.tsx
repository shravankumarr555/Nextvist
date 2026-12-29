"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Loader2,
  Printer,
  Sparkles,
} from "lucide-react";
import type { LoyaltyProgram, Merchant } from "@/types/loyalty";
import { getContrastTextColor, normalizeHex } from "@/lib/colors";
import { CATEGORY_PRESETS } from "@/lib/onboarding-presets";
import { CategoryIcon } from "@/components/OnboardingPreviews";

type PosterFormat = "A4" | "A5" | "Table tent";
type PosterStyle = "Your card" | "Paper" | "Bold";

interface PostersClientProps {
  merchant: Merchant;
  program: LoyaltyProgram;
  categoryLabel: string;
  lanOrigin: string | null;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
): number {
  const words = text.split(/\s+/);
  let line = "";
  let currentY = y;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

export function PostersClient({
  merchant,
  program,
  categoryLabel,
  lanOrigin,
}: PostersClientProps) {
  const storyQrRef = useRef<HTMLDivElement>(null);

  const [format, setFormat] = useState<PosterFormat>("A4");
  const [styleMode, setStyleMode] = useState<PosterStyle>("Your card");
  const [headline, setHeadline] = useState("Get your stamp card");
  const [subtext, setSubtext] = useState(
    `Scan with your phone camera. ${program.stamps_required} stamps get you ${program.reward_title}.`
  );
  const [downloadingStory, setDownloadingStory] = useState(false);
  const [copiedStory, setCopiedStory] = useState(false);

  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => ""
  );
  const isLocal = origin.includes("localhost") || origin.includes("127.0.0.1");
  const baseUrl = (isLocal && lanOrigin ? lanOrigin : origin).replace(/\/+$/, "");
  const joinUrl = `${baseUrl}/join/${program.id}`;

  const matchedCategory =
    CATEGORY_PRESETS.find((c) => c.label === categoryLabel) ??
    CATEGORY_PRESETS[0];

  const brandBg = normalizeHex(merchant.brand_color);
  const brandFg = getContrastTextColor(brandBg);

  const posterTheme =
    styleMode === "Your card"
      ? {
          bg: brandBg,
          fg: brandFg,
          muted:
            brandFg === "#111827"
              ? "rgba(17,24,39,0.7)"
              : "rgba(255,255,255,0.78)",
          badgeBg:
            brandFg === "#111827"
              ? "rgba(17,24,39,0.08)"
              : "rgba(255,255,255,0.14)",
          accent: brandFg === "#111827" ? "#111827" : "#FFFFFF",
        }
      : styleMode === "Paper"
      ? {
          bg: "#F5F0E6",
          fg: "#18181B",
          muted: "#52525B",
          badgeBg: "rgba(24,24,27,0.07)",
          accent: "#18181B",
        }
      : {
          bg: "#09090B",
          fg: "#FFFFFF",
          muted: "#A1A1AA",
          badgeBg: "rgba(16,185,129,0.16)",
          accent: "#34D399",
        };

  const formatAspectClass =
    format === "A4"
      ? "max-w-[420px] min-h-[540px]"
      : format === "A5"
      ? "max-w-[360px] min-h-[470px]"
      : "max-w-[440px] min-h-[380px]";

  async function handleDownloadStoryPng() {
    const svgEl = storyQrRef.current?.querySelector("svg");
    if (!svgEl) return;

    setDownloadingStory(true);
    try {
      const serializer = new XMLSerializer();
      const svgStr = serializer.serializeToString(svgEl);
      const svgBlob = new Blob([svgStr], {
        type: "image/svg+xml;charset=utf-8",
      });
      const svgUrl = URL.createObjectURL(svgBlob);

      const qrImg = new Image();
      await new Promise<void>((resolve, reject) => {
        qrImg.onload = () => resolve();
        qrImg.onerror = () => reject(new Error("Could not render QR image."));
        qrImg.src = svgUrl;
      });

      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1920;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Background
      ctx.fillStyle = posterTheme.bg;
      ctx.fillRect(0, 0, 1080, 1920);

      // Subtle top radial highlight
      const grad = ctx.createRadialGradient(540, 320, 60, 540, 320, 680);
      grad.addColorStop(0, "rgba(255,255,255,0.16)");
      grad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1080, 1920);

      // Shop Name Pill
      ctx.fillStyle = posterTheme.fg;
      ctx.textAlign = "center";
      ctx.font = "700 42px sans-serif";
      ctx.fillText(merchant.shop_name.toUpperCase(), 540, 250);

      // Headline
      ctx.font = "800 84px sans-serif";
      const afterHeadlineY = wrapCanvasText(
        ctx,
        headline || "Get your stamp card",
        540,
        430,
        880,
        102
      );

      // Subtext
      ctx.fillStyle = posterTheme.muted;
      ctx.font = "500 40px sans-serif";
      wrapCanvasText(
        ctx,
        subtext,
        540,
        afterHeadlineY + 36,
        820,
        56
      );

      // White Rounded QR Container
      const qrBoxSize = 620;
      const qrBoxX = (1080 - qrBoxSize) / 2;
      const qrBoxY = 820;
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.roundRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 48);
      ctx.fill();

      ctx.drawImage(qrImg, qrBoxX + 60, qrBoxY + 60, qrBoxSize - 120, qrBoxSize - 120);

      // Footer
      ctx.fillStyle = posterTheme.muted;
      ctx.font = "600 32px sans-serif";
      ctx.fillText(
        "No app needed · Apple Wallet & Google Wallet",
        540,
        1580
      );

      ctx.fillStyle = posterTheme.fg;
      ctx.font = "700 34px sans-serif";
      ctx.fillText("Tap link sticker or scan to join", 540, 1660);

      URL.revokeObjectURL(svgUrl);

      const pngUrl = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.href = pngUrl;
      link.download = `${
        merchant.shop_name.toLowerCase().replace(/[^a-z0-9]+/g, "-") ||
        "nextvisit"
      }-story-1080x1920.png`;
      link.click();
    } finally {
      setDownloadingStory(false);
    }
  }

  async function handleCopyStoryLink() {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopiedStory(true);
      setTimeout(() => setCopiedStory(false), 2000);
    } catch {
      // Ignore
    }
  }

  return (
    <div className="space-y-6">
      {/* Hidden high-res QR SVG used for 1080x1920 canvas export */}
      <div ref={storyQrRef} className="sr-only" aria-hidden="true">
        <QRCodeSVG
          value={joinUrl}
          size={500}
          level="M"
          bgColor="#FFFFFF"
          fgColor="#09090B"
        />
      </div>

      {/* Header */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/dashboard/shop"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4B5563] hover:text-[#0F766E]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Shop Hub
          </Link>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#111827]">
            Posters &amp; Stories
          </h1>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="btn-3d-gold inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-extrabold"
        >
          <Printer className="h-4 w-4" />
          Print or save as PDF
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Controls */}
        <div className="no-print space-y-5 rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-6 shadow-xs lg:col-span-5">
          {/* Format Selector Pills */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
              Format
            </label>
            <div className="mt-2 inline-flex rounded-full border border-[#E5E7EB] bg-[#F8F9FA] p-1">
              {(["A4", "A5", "Table tent"] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setFormat(item)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                    format === item
                      ? "bg-[#0F766E] text-white shadow-xs"
                      : "text-[#4B5563] hover:text-[#111827]"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          {/* Style Selector Pills */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
              Style
            </label>
            <div className="mt-2 inline-flex rounded-full border border-[#E5E7EB] bg-[#F8F9FA] p-1">
              {(["Your card", "Paper", "Bold"] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setStyleMode(item)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                    styleMode === item
                      ? "bg-[#0F766E] text-white shadow-xs"
                      : "text-[#4B5563] hover:text-[#111827]"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          {/* Editable Headline */}
          <div>
            <label
              htmlFor="poster-headline"
              className="block text-xs font-semibold uppercase tracking-wider text-[#4B5563]"
            >
              Headline
            </label>
            <input
              id="poster-headline"
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="mt-1.5 w-full rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] px-4 py-2.5 text-sm font-medium text-[#111827] outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15"
            />
          </div>

          {/* Editable Line under it */}
          <div>
            <label
              htmlFor="poster-subtext"
              className="block text-xs font-semibold uppercase tracking-wider text-[#4B5563]"
            >
              Line under it
            </label>
            <textarea
              id="poster-subtext"
              rows={2}
              value={subtext}
              onChange={(e) => setSubtext(e.target.value)}
              className="mt-1.5 w-full rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] px-4 py-2.5 text-sm text-[#111827] outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15"
            />
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0F766E] px-5 py-3.5 text-sm font-semibold text-white hover:bg-[#115E59]"
          >
            <Printer className="h-4 w-4" />
            Print or save as PDF ({format})
          </button>
        </div>

        {/* Live Poster Preview Card */}
        <div className="lg:col-span-7 flex justify-center">
          <div
            className={`relative flex w-full flex-col items-center justify-between overflow-hidden rounded-3xl p-8 text-center shadow-xl ring-1 ring-black/10 transition-all duration-300 ${formatAspectClass}`}
            style={{
              backgroundColor: posterTheme.bg,
              color: posterTheme.fg,
            }}
          >
            {/* Subtle Watermark Icon */}
            <div
              className="pointer-events-none absolute -right-10 -top-10 opacity-10"
              style={{ color: posterTheme.accent }}
            >
              <CategoryIcon icon={matchedCategory.icon} className="h-44 w-44" />
            </div>

            <div className="relative z-10 w-full">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold uppercase tracking-widest"
                style={{ backgroundColor: posterTheme.badgeBg }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {merchant.shop_name}
              </span>

              <h2 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-4xl">
                {headline || "Get your stamp card"}
              </h2>
              <p
                className="mx-auto mt-3 max-w-sm text-sm leading-relaxed"
                style={{ color: posterTheme.muted }}
              >
                {subtext}
              </p>
            </div>

            {/* Scannable QR Box */}
            <div className="relative z-10 my-7 rounded-3xl bg-white p-5 shadow-lg">
              <QRCodeSVG
                value={joinUrl}
                size={format === "Table tent" ? 165 : 195}
                level="M"
                bgColor="#FFFFFF"
                fgColor="#09090B"
              />
            </div>

            {/* Poster Footer */}
            <div className="relative z-10 space-y-1">
              <p className="text-xs font-semibold">
                No app needed · Apple Wallet and Google Wallet
              </p>
              <p
                className="break-all font-mono text-[11px]"
                style={{ color: posterTheme.muted }}
              >
                {joinUrl}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Instagram Story Section */}
      <div className="no-print rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F0FDFA] text-[#0F766E]">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-[#111827]">
                Instagram Story
              </h2>
              <p className="mt-0.5 text-sm text-[#4B5563]">
                Post it with a link sticker, so followers can join in one tap.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={downloadingStory}
              onClick={() => void handleDownloadStoryPng()}
              className="inline-flex items-center gap-2 rounded-full bg-[#0F766E] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#115E59] disabled:opacity-60"
            >
              {downloadingStory ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              Download the story image
            </button>

            <button
              type="button"
              onClick={() => void handleCopyStoryLink()}
              className="inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-[#FFFFFF] px-5 py-2.5 text-xs font-semibold text-[#111827] hover:bg-[#F0FDFA] hover:text-[#0F766E]"
            >
              {copiedStory ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#059669]" />
                  Copied story link
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy story link
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
