"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Award,
  Check,
  Coins,
  Layers,
  QrCode,
  ScanLine,
  Smartphone,
  Sparkles,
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
      "Scan any pass from your phone browser to issue +1 stamp, trigger lock-screen updates, and redeem rewards.",
    icon: Zap,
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
    bgClass: "bg-gradient-to-br from-[#29211E] via-[#1C1917] to-[#141413]",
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
    bgClass: "bg-gradient-to-br from-[#1E3A5F] to-[#0F172A]",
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
    bgClass: "bg-gradient-to-br from-[#451A03] to-[#1C1917]",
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
    bgClass: "bg-gradient-to-br from-[#7C2D12] to-[#29211E]",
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
    bgClass: "bg-gradient-to-br from-[#14532D] to-[#052E16]",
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
    bgClass: "bg-gradient-to-br from-[#4A044E] to-[#1E1B4B]",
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
    <div className="relative overflow-hidden bg-[#E6E3DD] text-[#18181B]">
      {/* Subtle Tactile Warm Paper Texture */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="warm-paper-dots absolute inset-0 opacity-70" />
        <div className="absolute -left-24 top-0 h-[420px] w-[420px] rounded-full bg-[#F4F2ED]/80 blur-[100px]" />
        <div className="absolute right-0 top-24 h-[380px] w-[380px] rounded-full bg-[#A3E635]/15 blur-[120px]" />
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
            <div className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-[#F4F2ED] px-4 py-1.5 text-xs font-bold text-[#18181B] shadow-2xs">
              <span className="text-[#4D7C0F]">✦</span>
              Apple Wallet &amp; Google Wallet Ready — Zero App Downloads
            </div>

            <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-[#18181B] sm:text-5xl lg:text-[3.6rem] lg:leading-[1.05]">
              Make your loyalty card{" "}
              <span className="inline-block rounded-2xl bg-[#A3E635] px-3 py-0.5 text-[#141413]">
                in two minutes
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#52525B] sm:text-lg">
              NextVisit turns any phone into a repeat-visit machine. Launch warm,
              branded stamp cards straight into Apple Wallet &amp; Google Wallet
              with counter QR posters and lock-screen reminders.
            </p>

            {/* Primary & Live Demo CTAs */}
            <div className="mt-8 flex flex-col gap-3.5 sm:flex-row sm:items-center">
              <Link
                href={isLoggedIn ? "/dashboard" : "/start"}
                className="group inline-flex items-center justify-center gap-2 rounded-full border border-black/15 bg-[#A3E635] px-7 py-3.5 text-sm font-extrabold text-[#141413] shadow-sm transition-all hover:scale-[1.02] hover:bg-[#bef264] active:scale-[0.99]"
              >
                {isLoggedIn
                  ? shopName
                    ? `Go to ${shopName}`
                    : "Go to My Shop"
                  : "Create your card"}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>

              <button
                type="button"
                onClick={handleSimulateScan}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-black/15 bg-[#F4F2ED] px-6 py-3.5 text-sm font-bold text-[#18181B] shadow-2xs transition-all hover:bg-white active:scale-[0.98]"
              >
                <ScanLine className="h-4 w-4 text-[#4D7C0F]" />
                Live Demo Scan
              </button>
            </div>

            {/* Metric Strip */}
            <div className="mt-9 inline-flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-black/10 bg-[#F4F2ED] px-4 py-2.5 text-xs font-semibold text-[#52525B] shadow-2xs">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#A3E635] ring-1 ring-black/20" />
                2-Min Setup
              </span>
              <span className="text-black/20">•</span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#1C1917]" />
                Lock-Screen Push Alerts
              </span>
              <span className="text-black/20">•</span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#B45309]" />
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

      {/* 5-SLIDE INTERACTIVE FEATURE SHOWCASE */}
      <FeatureShowcaseCarousel />

      {/* SECTION 1: 3-STEP FLOW */}
      <section className="relative border-t border-black/10 bg-[#E6E3DD] py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.5 }}
            className="max-w-2xl"
          >
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#52525B]">
              How NextVisit Works
            </p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#18181B] sm:text-4xl">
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
                  className="group relative overflow-hidden rounded-3xl border border-black/10 bg-[#F4F2ED] p-7 shadow-2xs transition-shadow hover:shadow-md"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#1C1917] text-[#A3E635] shadow-xs">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="font-mono text-xs font-extrabold tracking-widest text-[#52525B]">
                      {item.step}
                    </span>
                  </div>

                  <h3 className="mt-6 text-lg font-extrabold tracking-tight text-[#18181B]">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#52525B]">
                    {item.description}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 2: INTERACTIVE CARD DECK SHOWCASE */}
      <section className="relative border-t border-black/10 bg-[#EFECE6] py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.5 }}
              className="max-w-2xl"
            >
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#52525B]">
                Card Architecture
              </p>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#18181B] sm:text-4xl">
                Wallet Pass Formats
              </h2>
              <p className="mt-3 text-sm text-[#52525B] sm:text-base">
                Launch with our Stamp Card today and explore upcoming NextVisit
                pass formats designed for local shops.
              </p>
            </motion.div>

            {/* Live Apple / Google Toggle */}
            <div className="inline-flex self-start rounded-full border border-black/10 bg-[#F4F2ED] p-1 text-xs font-bold shadow-2xs">
              <button
                type="button"
                onClick={() => setDeckPlatform("apple")}
                className={`rounded-full px-4 py-1.5 transition-all ${
                  deckPlatform === "apple"
                    ? "bg-[#1C1917] text-white shadow-xs"
                    : "text-[#52525B] hover:text-[#18181B]"
                }`}
              >
                Apple Wallet
              </button>
              <button
                type="button"
                onClick={() => setDeckPlatform("google")}
                className={`rounded-full px-4 py-1.5 transition-all ${
                  deckPlatform === "google"
                    ? "bg-[#1C1917] text-white shadow-xs"
                    : "text-[#52525B] hover:text-[#18181B]"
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
                  className="group flex flex-col justify-between rounded-3xl border border-black/10 bg-[#F4F2ED] p-5 shadow-2xs transition-shadow hover:shadow-md"
                >
                  <div>
                    <div className="mb-4 flex items-center justify-between">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
                          card.live
                            ? "border border-black/10 bg-[#A3E635] text-[#141413]"
                            : "border border-black/10 bg-[#E6E3DD] text-[#52525B]"
                        }`}
                      >
                        {card.live && (
                          <span className="h-1.5 w-1.5 rounded-full bg-[#141413]" />
                        )}
                        {card.badge}
                      </span>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#52525B]">
                        {deckPlatform === "apple" ? "Apple Pass" : "Google Pass"}
                      </span>
                    </div>

                    {/* Mini Tactile Pass Preview */}
                    <div
                      className={`relative overflow-hidden rounded-2xl border border-black/15 ${card.bgClass} p-5 text-[#F4F2ED] shadow-md`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15 text-white">
                            <Icon className="h-4 w-4" />
                          </span>
                          <div>
                            <p className="text-xs font-bold text-white">
                              NextVisit
                            </p>
                            <p className="text-[10px] uppercase tracking-widest text-white/65">
                              {card.name}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-xs font-semibold text-white/90">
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
                                  ? "bg-[#A3E635] text-[#141413]"
                                  : "border border-dashed border-white/25 text-white/45"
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
                        <div className="mt-5 rounded-xl border border-white/10 bg-black/25 px-3.5 py-3">
                          <p className="font-mono text-lg font-bold text-white">
                            {card.metric}
                          </p>
                          <p className="mt-0.5 text-[11px] text-stone-200">
                            {card.detail}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="mt-5">
                      <h3 className="text-lg font-extrabold text-[#18181B]">
                        {card.name}
                      </h3>
                      <p className="mt-1 text-sm text-[#52525B]">
                        {card.subtitle}
                      </p>
                    </div>
                  </div>

                  <Link
                    href={isLoggedIn ? "/start?new=1" : "/start"}
                    className={`mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full border px-5 py-2.5 text-xs font-extrabold transition-all ${
                      card.live
                        ? "border-black/15 bg-[#A3E635] text-[#141413] hover:bg-[#bef264]"
                        : "border-black/10 bg-[#E6E3DD] text-[#18181B] hover:bg-white"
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

      {/* SECTION 3: FINAL ESPRESSO CONVERSION BANNER */}
      <section className="relative border-t border-black/10 bg-[#E6E3DD] py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.5 }}
            className="relative overflow-hidden rounded-3xl border border-black/15 bg-[#1C1917] p-8 text-center text-[#F4F2ED] shadow-2xl sm:p-14"
          >
            <div className="pointer-events-none absolute -left-20 -top-20 h-60 w-60 rounded-full bg-[#A3E635]/15 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-20 -right-20 h-60 w-60 rounded-full bg-[#D97706]/15 blur-3xl" />

            <p className="relative text-xs font-bold uppercase tracking-[0.22em] text-[#A3E635]">
              NextVisit — Digital loyalty cards in two minutes
            </p>
            <h2 className="relative mx-auto mt-4 max-w-2xl text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Ready to turn first-time visitors into everyday regulars?
            </h2>
            <p className="relative mx-auto mt-4 max-w-xl text-sm text-stone-300 sm:text-base">
              Design your custom stamp card, print your counter QR, and start
              scanning passes in under two minutes.
            </p>

            <div className="relative mt-8 flex justify-center">
              <Link
                href={isLoggedIn ? "/dashboard" : "/start"}
                className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-[#A3E635] px-8 py-4 text-sm font-extrabold text-[#141413] shadow-lg transition-all hover:scale-[1.03] hover:bg-[#bef264]"
              >
                {isLoggedIn ? "Go to My Shop" : "Launch Your Free Loyalty Card"}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  );
}
