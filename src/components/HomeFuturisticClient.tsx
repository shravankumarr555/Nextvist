"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Award,
  BellRing,
  Building2,
  Check,
  ChevronDown,
  Coins,
  Layers,
  QrCode,
  ScanLine,
  Smartphone,
  Sparkles,
  Star,
  Tablet,
  Ticket,
  Wallet,
  Zap,
} from "lucide-react";
import { Futuristic3DCard } from "./Futuristic3DCard";
import { FeatureShowcaseCarousel } from "./FeatureShowcaseCarousel";

const STEPS = [
  {
    step: "01",
    title: "Design in 2 Mins",
    description:
      "Choose your category, match your shop colours, add your logo or monogram, and preview your Apple & Google Wallet pass live.",
    icon: Smartphone,
  },
  {
    step: "02",
    title: "Customer Scans QR",
    description:
      "Place your counter QR stand at checkout. Customers join in 10 seconds with name and phone—zero app downloads.",
    icon: QrCode,
  },
  {
    step: "03",
    title: "Tap & Stamp at Counter",
    description:
      "Scan any pass from your phone browser or Counter Tablet to issue +1 stamp, trigger lock-screen alerts, and redeem rewards.",
    icon: Zap,
  },
];

const BENTO_ACCORDIONS = [
  {
    id: "kiosk",
    tag: "Counter Experience",
    title: "1-Tap Counter Tablet / Kiosk",
    summary:
      "Turn any spare iPad or Android phone at the register into a locked self-serve stamp terminal.",
    details:
      "Displays a rotating 45-second anti-fraud QR code alongside camera wallet scanning, customizable cooldowns (minutes to months), Screen Wake Lock, and 4-digit owner PIN exit.",
    icon: Tablet,
  },
  {
    id: "reviews",
    tag: "Reputation Growth",
    title: "Automated Google Review Booster",
    summary:
      "Capture 5-star Google reviews automatically while catching low ratings privately.",
    details:
      "Happy 4–5 star customers route straight to your Google Business Profile review dialog, while 1–3 star feedback goes directly to your private owner inbox.",
    icon: Star,
  },
  {
    id: "multistore",
    tag: "Scale & Control",
    title: "Multi-Store & Team Roles",
    summary:
      "Run one shared customer loyalty card across multiple branches with unique Store IDs.",
    details:
      "Assign Manager or Staff logins scoped to specific branches, track per-location stamp velocity, and route each branch to its own Google Review listing.",
    icon: Building2,
  },
  {
    id: "wallet-push",
    tag: "Zero App Friction",
    title: "Apple & Google Wallet + Web Push Alerts",
    summary:
      "Live right inside native phone wallets with free lock-screen Web Push campaigns.",
    details:
      "Customers save their pass in seconds with no app store install, and receive branded lock-screen stamp receipts, birthday bonuses, and win-back offers.",
    icon: BellRing,
  },
];

const DECK_CARDS = [
  {
    id: "stamps",
    name: "Stamp Card",
    badge: "Live MVP",
    live: true,
    subtitle: "8-stamp coffee, salon & retail punch card",
    metric: "5 / 8 Stamps",
    detail: "Free Coffee after 8 visits",
    bgClass: "bg-gradient-to-br from-[#7B668E] via-[#6B587C] to-[#2C2830]",
    icon: Sparkles,
  },
  {
    id: "points",
    name: "Points Wallet",
    badge: "Preview",
    live: false,
    subtitle: "Earn points on every rupee spent",
    metric: "420 PTS",
    detail: "10 pts per ₹100 · ₹150 reward at 500",
    bgClass: "bg-gradient-to-br from-[#6B587C] to-[#3A3044]",
    icon: Coins,
  },
  {
    id: "vip",
    name: "VIP Tier Pass",
    badge: "Preview",
    live: false,
    subtitle: "Bronze, Silver & Gold status tiers",
    metric: "GOLD TIER",
    detail: "15% off + Priority Booking",
    bgClass: "bg-gradient-to-br from-[#746086] to-[#2C2830]",
    icon: Award,
  },
  {
    id: "prepaid",
    name: "Prepaid Balance",
    badge: "Preview",
    live: false,
    subtitle: "Stored value & digital gift cards",
    metric: "₹1,250",
    detail: "+10% bonus credit on top-ups",
    bgClass: "bg-gradient-to-br from-[#5B4A6A] to-[#2C2830]",
    icon: Wallet,
  },
  {
    id: "pack",
    name: "Multi-Visit Pack",
    badge: "Preview",
    live: false,
    subtitle: "Pre-paid session bundles for salons & hotels",
    metric: "4 / 10 Visits",
    detail: "Blow-dry, spa & car wash packs",
    bgClass: "bg-gradient-to-br from-[#6B587C] to-[#241F29]",
    icon: Layers,
  },
  {
    id: "coupon",
    name: "Smart Coupon",
    badge: "Preview",
    live: false,
    subtitle: "One-time wallet promo vouchers",
    metric: "20% OFF",
    detail: "Auto-expires after redemption",
    bgClass: "bg-gradient-to-br from-[#7A648D] to-[#2C2830]",
    icon: Ticket,
  },
];

interface HomeFuturisticClientProps {
  initialLoggedIn?: boolean;
  shopName?: string;
}

export function HomeFuturisticClient({
  initialLoggedIn = false,
  shopName = "",
}: HomeFuturisticClientProps) {
  const [isLoggedIn, setIsLoggedIn] = useState(initialLoggedIn);
  const [openAccordionId, setOpenAccordionId] = useState<string>("kiosk");

  useEffect(() => {
    function handleAuthChanged(e: Event) {
      const detail = (e as CustomEvent<{ authenticated?: boolean }>).detail;
      if (typeof detail?.authenticated === "boolean") {
        setIsLoggedIn(detail.authenticated);
      }
    }
    window.addEventListener("nextvisit:auth-changed", handleAuthChanged);
    return () => {
      window.removeEventListener("nextvisit:auth-changed", handleAuthChanged);
    };
  }, []);

  const totalStamps = 8;
  const [heroStamps, setHeroStamps] = useState(5);
  const [lastAnimatedIdx, setLastAnimatedIdx] = useState<number | null>(null);
  const [pushMessage, setPushMessage] = useState<string | null>(
    "NextVisit: You're 3 stamps away from a Free Coffee!"
  );
  const [deckPlatform, setDeckPlatform] = useState<"apple" | "google">("apple");

  function handleSimulateScan() {
    const next = heroStamps >= totalStamps ? 1 : heroStamps + 1;
    setHeroStamps(next);
    setLastAnimatedIdx(next - 1);

    const remaining = totalStamps - next;
    if (remaining === 0) {
      setPushMessage("NextVisit: Reward unlocked — claim your Free Coffee!");
    } else if (remaining === 1) {
      setPushMessage("NextVisit: Just 1 stamp away from a Free Coffee!");
    } else {
      setPushMessage(
        `NextVisit: You're ${remaining} stamps away from a Free Coffee!`
      );
    }
  }

  return (
    <div className="relative overflow-hidden bg-[#2C2830] text-[#F8F7FA]">
      {/* Subtle Luxury Charcoal & Dusty Purple Backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="warm-paper-dots absolute inset-0 opacity-65" />
        <div className="absolute -left-24 top-0 h-[420px] w-[420px] rounded-full bg-[#6B587C]/25 blur-[120px]" />
        <div className="absolute right-0 top-24 h-[380px] w-[380px] rounded-full bg-[#F3BF4C]/12 blur-[120px]" />
      </div>

      {/* HERO SECTION */}
      <section className="relative mx-auto max-w-6xl px-4 pb-20 pt-12 sm:px-6 sm:pt-20 lg:pb-28">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Left Column */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: "easeOut" }}
            className="lg:col-span-7"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-[#6B587C]/60 bg-[#6B587C]/30 px-4 py-1.5 text-xs font-bold text-[#F8F7FA] shadow-2xs">
              <span className="h-2 w-2 rounded-full bg-[#F3BF4C]" />
              Apple Wallet &amp; Google Wallet Ready — Zero App Downloads
            </div>

            <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-[#F8F7FA] sm:text-5xl lg:text-[3.55rem] lg:leading-[1.06]">
              Every visit counts. Build{" "}
              <span className="inline-block rounded-2xl bg-[#F3BF4C] px-3.5 py-0.5 text-[#2C2830] shadow-[0_4px_0_#B68824]">
                customer loyalty
              </span>{" "}
              effortlessly.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#C5BCD0] sm:text-lg">
              NextVisit turns any phone into a repeat-visit engine. Launch sleek,
              branded stamp cards straight into Apple Wallet &amp; Google Wallet
              with counter QR kiosks, review boosters, and lock-screen push alerts.
            </p>

            {/* Primary 3D Gold CTA & Live Demo Scan */}
            <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center">
              <Link
                href={isLoggedIn ? "/dashboard" : "/start"}
                className="btn-3d-gold group inline-flex items-center justify-center gap-2 rounded-full px-7 py-3.5 text-sm font-extrabold"
              >
                {isLoggedIn
                  ? shopName
                    ? `Go to ${shopName}`
                    : "Go to My Shop"
                  : "Start Free Trial"}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>

              <button
                type="button"
                onClick={handleSimulateScan}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-[#6B587C]/65 bg-[#362F3D] px-6 py-3.5 text-sm font-bold text-[#F8F7FA] shadow-2xs transition-all hover:bg-[#6B587C] active:scale-[0.98]"
              >
                <ScanLine className="h-4 w-4 text-[#F3BF4C]" />
                Live Demo Scan
              </button>
            </div>

            {/* Metric Strip */}
            <div className="mt-9 inline-flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-[#6B587C]/50 bg-[#362F3D]/80 px-4 py-2.5 text-xs font-semibold text-[#C5BCD0] shadow-2xs">
              <span className="flex items-center gap-1.5 text-[#F8F7FA]">
                <span className="h-2 w-2 rounded-full bg-[#F3BF4C]" />
                2-Min Setup
              </span>
              <span className="text-[#6B587C]">•</span>
              <span className="flex items-center gap-1.5 text-[#F8F7FA]">
                <span className="h-2 w-2 rounded-full bg-[#6B587C]" />
                Free Lock-Screen Web Push
              </span>
              <span className="text-[#6B587C]">•</span>
              <span className="flex items-center gap-1.5 text-[#F8F7FA]">
                <span className="h-2 w-2 rounded-full bg-[#F3BF4C]" />
                First 100 Stamps Free
              </span>
            </div>
          </motion.div>

          {/* Right Column: Interactive 3D Floating Wallet Pass */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.1, ease: "easeOut" }}
            className="lg:col-span-5"
          >
            <Futuristic3DCard
              shopName="NextVisit"
              stampsRequired={totalStamps}
              currentStamps={heroStamps}
              rewardTitle="Free Coffee"
              memberName="Maya Lin"
              memberCode="Q7K2ZD"
              walletPlatform="apple"
              theme="obsidian"
              showSimulateButton
              onSimulateScan={handleSimulateScan}
              notificationText={pushMessage}
              lastAnimatedIndex={lastAnimatedIdx}
            />
          </motion.div>
        </div>
      </section>

      {/* BENTO FEATURE ACCORDIONS WITH ROUNDED ARCH MOTIFS */}
      <section className="relative border-t border-[#6B587C]/35 bg-[#231F27] py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#F3BF4C]">
              Built For Modern Shops
            </p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#F8F7FA] sm:text-4xl">
              Everything required to bring every visitor back.
            </h2>
            <p className="mt-3 text-sm text-[#C5BCD0] sm:text-base">
              Tap any card below to inspect how NextVisit connects counter tablets,
              Google Reviews, multi-store teams, and native wallet passes.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {BENTO_ACCORDIONS.map((item) => {
              const Icon = item.icon;
              const isOpen = openAccordionId === item.id;
              return (
                <div
                  key={item.id}
                  className={`relative overflow-hidden rounded-3xl border transition-all duration-300 ${
                    isOpen
                      ? "border-[#F3BF4C]/45 bg-[#6B587C] text-[#F8F7FA] shadow-[0_24px_54px_-20px_rgba(107,88,124,0.65)]"
                      : "border-[#6B587C]/45 bg-[#2C2830] text-[#F8F7FA] hover:border-[#6B587C]"
                  }`}
                >
                  {/* Rounded Arch Decorative Motif */}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute -right-6 -top-6 h-32 w-24 rounded-t-full border-2 transition-colors ${
                      isOpen ? "border-[#F3BF4C]/45" : "border-[#6B587C]/35"
                    }`}
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setOpenAccordionId(isOpen ? "" : item.id)
                    }
                    aria-expanded={isOpen}
                    className="flex w-full items-start justify-between gap-4 p-6 text-left sm:p-7"
                  >
                    <div className="flex items-start gap-4">
                      {/* Arch Icon Frame */}
                      <div
                        className={`flex h-14 w-11 shrink-0 items-center justify-center rounded-t-full rounded-b-xl shadow-xs transition-colors ${
                          isOpen
                            ? "bg-[#F3BF4C] text-[#2C2830]"
                            : "bg-[#6B587C]/50 text-[#F3BF4C]"
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <span
                          className={`text-[11px] font-bold uppercase tracking-[0.18em] ${
                            isOpen ? "text-[#F3BF4C]" : "text-[#C5BCD0]"
                          }`}
                        >
                          {item.tag}
                        </span>
                        <h3 className="mt-1 text-lg font-extrabold tracking-tight text-[#F8F7FA]">
                          {item.title}
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-[#C5BCD0]">
                          {item.summary}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-transform duration-300 ${
                        isOpen
                          ? "rotate-180 border-[#F3BF4C]/45 bg-[#2C2830]/40 text-[#F3BF4C]"
                          : "border-[#6B587C]/60 bg-[#362F3D] text-[#F8F7FA]"
                      }`}
                    >
                      <ChevronDown className="h-4 w-4" />
                    </span>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25, ease: "easeOut" }}
                        className="overflow-hidden"
                      >
                        <div className="border-t border-white/15 px-6 pb-6 pt-4 text-sm leading-relaxed text-[#F8F7FA]/90 sm:px-7">
                          {item.details}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5-SLIDE INTERACTIVE FEATURE SHOWCASE */}
      <FeatureShowcaseCarousel />

      {/* SECTION 1: 3-STEP FLOW */}
      <section className="relative border-t border-[#6B587C]/35 bg-[#2C2830] py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.5 }}
            className="max-w-2xl"
          >
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#F3BF4C]">
              How NextVisit Works
            </p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#F8F7FA] sm:text-4xl">
              From blank card to repeat visits on autopilot.
            </h2>
          </motion.div>

          <div
            className="mt-12 grid gap-6 md:grid-cols-3"
            style={{ perspective: "1000px" }}
          >
            {STEPS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.step}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.45, delay: idx * 0.08 }}
                  whileHover={{ y: -6 }}
                  className="group relative overflow-hidden rounded-3xl border border-[#6B587C]/45 bg-[#362F3D] p-7 shadow-2xs transition-shadow hover:border-[#F3BF4C]/40 hover:shadow-xl"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#6B587C] text-[#F3BF4C] shadow-xs">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="font-mono text-xs font-extrabold tracking-widest text-[#C5BCD0]">
                      {item.step}
                    </span>
                  </div>

                  <h3 className="mt-6 text-lg font-extrabold tracking-tight text-[#F8F7FA]">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#C5BCD0]">
                    {item.description}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 2: INTERACTIVE CARD DECK SHOWCASE */}
      <section className="relative border-t border-[#6B587C]/35 bg-[#231F27] py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.5 }}
              className="max-w-2xl"
            >
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#F3BF4C]">
                Card Architecture
              </p>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#F8F7FA] sm:text-4xl">
                Wallet Pass Formats
              </h2>
              <p className="mt-3 text-sm text-[#C5BCD0] sm:text-base">
                Launch with our Stamp Card today and explore upcoming NextVisit
                pass formats designed for local shops.
              </p>
            </motion.div>

            {/* Live Apple / Google Toggle */}
            <div className="inline-flex self-start rounded-full border border-[#6B587C]/50 bg-[#2C2830] p-1 text-xs font-bold shadow-2xs">
              <button
                type="button"
                onClick={() => setDeckPlatform("apple")}
                className={`rounded-full px-4 py-1.5 transition-all ${
                  deckPlatform === "apple"
                    ? "bg-[#F3BF4C] text-[#2C2830] shadow-xs"
                    : "text-[#C5BCD0] hover:text-[#F8F7FA]"
                }`}
              >
                Apple Wallet
              </button>
              <button
                type="button"
                onClick={() => setDeckPlatform("google")}
                className={`rounded-full px-4 py-1.5 transition-all ${
                  deckPlatform === "google"
                    ? "bg-[#F3BF4C] text-[#2C2830] shadow-xs"
                    : "text-[#C5BCD0] hover:text-[#F8F7FA]"
                }`}
              >
                Google Wallet
              </button>
            </div>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {DECK_CARDS.map((card, idx) => {
              const Icon = card.icon;
              return (
                <motion.div
                  key={card.id}
                  initial={{ opacity: 0, y: 22 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.45, delay: idx * 0.05 }}
                  whileHover={{ y: -6 }}
                  className="group flex flex-col justify-between rounded-3xl border border-[#6B587C]/45 bg-[#2C2830] p-5 shadow-2xs transition-shadow hover:border-[#F3BF4C]/45 hover:shadow-xl"
                >
                  <div>
                    <div className="mb-4 flex items-center justify-between">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
                          card.live
                            ? "bg-[#F3BF4C] text-[#2C2830]"
                            : "border border-[#6B587C]/50 bg-[#362F3D] text-[#C5BCD0]"
                        }`}
                      >
                        {card.live && (
                          <span className="h-1.5 w-1.5 rounded-full bg-[#2C2830]" />
                        )}
                        {card.badge}
                      </span>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#C5BCD0]">
                        {deckPlatform === "apple" ? "Apple Pass" : "Google Pass"}
                      </span>
                    </div>

                    {/* Mini Tactile Dusty Purple Pass Preview */}
                    <div
                      className={`relative overflow-hidden rounded-2xl border border-[#F3BF4C]/25 ${card.bgClass} p-5 text-[#F8F7FA] shadow-md`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F3BF4C]/20 text-[#F3BF4C]">
                            <Icon className="h-4 w-4" />
                          </span>
                          <div>
                            <p className="text-xs font-bold text-[#F8F7FA]">
                              NextVisit
                            </p>
                            <p className="text-[10px] uppercase tracking-widest text-[#C5BCD0]">
                              {card.name}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-xs font-semibold text-[#F8F7FA]">
                          {card.metric}
                        </span>
                      </div>

                      {card.id === "stamps" ? (
                        <div className="mt-5 grid grid-cols-4 gap-2">
                          {Array.from({ length: 8 }).map((_, sIdx) => (
                            <div
                              key={sIdx}
                              className={`flex h-7 items-center justify-center rounded-full text-[10px] font-bold ${
                                sIdx < 5
                                  ? "bg-[#F3BF4C] text-[#2C2830]"
                                  : "border border-dashed border-[#C5BCD0]/35 text-[#C5BCD0]/60"
                              }`}
                            >
                              {sIdx < 5 ? (
                                <Check className="h-3.5 w-3.5 stroke-[2.75]" />
                              ) : (
                                sIdx + 1
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="mt-5 rounded-xl border border-white/10 bg-[#2C2830]/55 px-3.5 py-3">
                          <p className="font-mono text-lg font-bold text-[#F3BF4C]">
                            {card.metric}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#C5BCD0]">
                            {card.detail}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="mt-5">
                      <h3 className="text-lg font-extrabold text-[#F8F7FA]">
                        {card.name}
                      </h3>
                      <p className="mt-1 text-sm text-[#C5BCD0]">
                        {card.subtitle}
                      </p>
                    </div>
                  </div>

                  <Link
                    href={isLoggedIn ? "/start?new=1" : "/start"}
                    className={`mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-extrabold transition-all ${
                      card.live
                        ? "btn-3d-gold"
                        : "border border-[#6B587C]/60 bg-[#362F3D] text-[#F8F7FA] hover:bg-[#6B587C]"
                    }`}
                  >
                    Launch This Card
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 3: FINAL DUSTY PURPLE CONVERSION BANNER */}
      <section className="relative border-t border-[#6B587C]/35 bg-[#2C2830] py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.5 }}
            className="relative overflow-hidden rounded-3xl border border-[#F3BF4C]/30 bg-gradient-to-br from-[#6B587C] via-[#5B496B] to-[#3B3046] p-8 text-center text-[#F8F7FA] shadow-2xl sm:p-14"
          >
            <div className="pointer-events-none absolute -left-20 -top-20 h-60 w-60 rounded-full bg-[#F3BF4C]/20 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-20 -right-20 h-60 w-60 rounded-full bg-[#2C2830]/40 blur-3xl" />

            <p className="relative text-xs font-bold uppercase tracking-[0.22em] text-[#F3BF4C]">
              NextVisit — Digital loyalty cards in two minutes
            </p>
            <h2 className="relative mx-auto mt-4 max-w-2xl text-3xl font-extrabold tracking-tight text-[#F8F7FA] sm:text-4xl">
              Ready to turn first-time visitors into everyday regulars?
            </h2>
            <p className="relative mx-auto mt-4 max-w-xl text-sm text-[#C5BCD0] sm:text-base">
              Design your custom stamp card, print your counter QR, and start
              scanning passes in under two minutes.
            </p>

            <div className="relative mt-8 flex justify-center">
              <Link
                href={isLoggedIn ? "/dashboard" : "/start"}
                className="btn-3d-gold inline-flex items-center gap-2 rounded-full px-8 py-4 text-sm font-extrabold"
              >
                {isLoggedIn ? "Go to My Shop" : "Start Free Trial"}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  );
}
