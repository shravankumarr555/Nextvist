"use client";

import { useState } from "react";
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
      "Choose your card type, match your shop colors, upload your logo, and preview your live 3D Apple & Google Wallet card.",
    icon: Smartphone,
    accent: "from-indigo-500/25 to-cyan-500/10 text-cyan-300 border-cyan-400/25",
  },
  {
    step: "02",
    title: "Customer Scans QR",
    description:
      "Place your counter QR stand at checkout. Customers join in 10 seconds with name and phone—zero app downloads.",
    icon: QrCode,
    accent: "from-cyan-500/25 to-emerald-500/10 text-emerald-300 border-emerald-400/25",
  },
  {
    step: "03",
    title: "Tap & Stamp at Counter",
    description:
      "Scan any pass from your phone browser to issue +1 stamp, push instant lock-screen updates, and redeem rewards.",
    icon: Zap,
    accent: "from-emerald-500/25 to-indigo-500/10 text-indigo-300 border-indigo-400/25",
  },
];

const DECK_CARDS = [
  {
    id: "stamps",
    name: "Stamp Card",
    badge: "Live MVP",
    live: true,
    subtitle: "8-stamp coffee & cafe punch card",
    metric: "5 / 8 Stamps",
    detail: "Free Coffee after 8 visits",
    gradient: "from-emerald-500/25 via-cyan-500/10 to-slate-900/90",
    ring: "border-emerald-400/35",
    icon: Sparkles,
  },
  {
    id: "points",
    name: "Points Wallet",
    badge: "Preview",
    live: false,
    subtitle: "Earn points on every dollar spent",
    metric: "420 PTS",
    detail: "10 pts per $1 · $10 reward at 500",
    gradient: "from-indigo-500/25 via-blue-500/10 to-slate-900/90",
    ring: "border-indigo-400/30",
    icon: Coins,
  },
  {
    id: "vip",
    name: "VIP Tier Pass",
    badge: "Preview",
    live: false,
    subtitle: "Bronze, Silver & Gold status tiers",
    metric: "GOLD TIER",
    detail: "15% off + Priority Pickup",
    gradient: "from-amber-400/20 via-emerald-500/10 to-slate-900/90",
    ring: "border-amber-300/30",
    icon: Award,
  },
  {
    id: "prepaid",
    name: "Prepaid Balance",
    badge: "Preview",
    live: false,
    subtitle: "Stored value & digital gift cards",
    metric: "$35.00",
    detail: "+10% bonus credit on reloads",
    gradient: "from-orange-500/25 via-rose-500/10 to-slate-900/90",
    ring: "border-orange-400/30",
    icon: Wallet,
  },
  {
    id: "pack",
    name: "Multi-Visit Pack",
    badge: "Preview",
    live: false,
    subtitle: "Pre-paid session bundles for studios",
    metric: "4 / 10 Visits",
    detail: "Pilates, salon & car wash packs",
    gradient: "from-cyan-500/25 via-slate-600/20 to-slate-900/90",
    ring: "border-cyan-400/30",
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
    gradient: "from-fuchsia-500/25 via-indigo-500/10 to-slate-900/90",
    ring: "border-fuchsia-400/30",
    icon: Ticket,
  },
];

export function HomeFuturisticClient() {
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
    <div className="relative overflow-hidden bg-[#06080F] text-white">
      {/* Ambient Radial Orbs + Futuristic Perspective Grid */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="futuristic-grid absolute inset-0 opacity-90" />
        <div className="absolute -left-32 top-0 h-[460px] w-[460px] rounded-full bg-indigo-600/25 blur-[130px]" />
        <div className="absolute right-0 top-20 h-[420px] w-[420px] rounded-full bg-cyan-500/20 blur-[130px]" />
        <div className="absolute bottom-1/3 left-1/3 h-[380px] w-[380px] rounded-full bg-emerald-500/15 blur-[140px]" />
      </div>

      {/* HERO SECTION */}
      <section className="relative mx-auto max-w-6xl px-4 pb-20 pt-12 sm:px-6 sm:pt-20 lg:pb-28">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Left Column */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="lg:col-span-7"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/25 bg-white/[0.04] px-4 py-1.5 text-xs font-medium text-cyan-200 shadow-[0_0_24px_rgba(6,182,212,0.18)] backdrop-blur-xl">
              <span className="text-emerald-400">✦</span>
              Apple Wallet &amp; Google Wallet Ready — Zero App Downloads
            </div>

            <h1 className="mt-6 text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-[3.6rem] lg:leading-[1.06]">
              Make your loyalty card{" "}
              <span className="bg-gradient-to-r from-white via-cyan-200 to-indigo-400 bg-clip-text text-transparent">
                in two minutes
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-400 sm:text-lg">
              NextVisit turns any phone into a loyalty powerhouse. Launch sleek
              digital stamp cards directly into Apple Wallet &amp; Google Wallet
              with instant counter QR signups and native push notifications.
            </p>

            {/* Primary & Live Demo CTAs */}
            <div className="mt-8 flex flex-col gap-3.5 sm:flex-row sm:items-center">
              <Link
                href="/start"
                className="group inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400 px-7 py-3.5 text-sm font-bold text-slate-950 shadow-[0_0_32px_rgba(6,182,212,0.4)] transition-all hover:scale-[1.02] hover:brightness-110 active:scale-[0.99]"
              >
                Create your card
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>

              <button
                type="button"
                onClick={handleSimulateScan}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-xl transition-all hover:border-cyan-400/40 hover:bg-white/[0.1] active:scale-[0.98]"
              >
                <ScanLine className="h-4 w-4 text-emerald-400" />
                Live Demo Scan
              </button>
            </div>

            {/* Metric Strip */}
            <div className="mt-9 inline-flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-2.5 text-xs font-medium text-slate-300 backdrop-blur-xl">
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                2-Min Setup
              </span>
              <span className="text-white/20">•</span>
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                Native Push Alerts
              </span>
              <span className="text-white/20">•</span>
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
                Instant QR Scan
              </span>
            </div>
          </motion.div>

          {/* Right Column: Interactive 3D Floating Wallet Pass */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.12, ease: "easeOut" }}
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

      {/* SECTION 1: 3-STEP HOLOGRAPHIC FLOW */}
      <section className="relative border-t border-white/10 py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.5 }}
            className="max-w-2xl"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">
              How NextVisit Works
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              From blank card to{" "}
              <span className="bg-gradient-to-r from-white via-cyan-200 to-indigo-400 bg-clip-text text-transparent">
                repeat visits on autopilot.
              </span>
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
                  initial={{ opacity: 0, y: 28 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.5, delay: idx * 0.1 }}
                  whileHover={{ y: -8, rotateX: 4, scale: 1.01 }}
                  className="group relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] p-7 backdrop-blur-xl transition-colors hover:border-cyan-400/35 hover:bg-white/[0.05]"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl border bg-gradient-to-br ${item.accent}`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="font-mono text-xs font-bold tracking-widest text-slate-400 group-hover:text-cyan-300">
                      {item.step}
                    </span>
                  </div>

                  <h3 className="mt-6 text-lg font-bold tracking-tight text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-400">
                    {item.description}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 2: INTERACTIVE CARD DECK SHOWCASE */}
      <section className="relative border-t border-white/10 py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.5 }}
              className="max-w-2xl"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-300">
                Card Architecture
              </p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Interactive{" "}
                <span className="bg-gradient-to-r from-white via-cyan-200 to-indigo-400 bg-clip-text text-transparent">
                  Wallet Pass Formats
                </span>
              </h2>
              <p className="mt-3 text-sm text-slate-400 sm:text-base">
                Start with our Stamp Card today and explore upcoming NextVisit
                wallet card styles designed for every local business.
              </p>
            </motion.div>

            {/* Live Apple / Google Toggle */}
            <div className="inline-flex self-start rounded-full border border-white/15 bg-white/[0.04] p-1 text-xs font-semibold backdrop-blur-xl">
              <button
                type="button"
                onClick={() => setDeckPlatform("apple")}
                className={`rounded-full px-4 py-1.5 transition-all ${
                  deckPlatform === "apple"
                    ? "bg-white text-slate-950 shadow-sm"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                Apple Wallet
              </button>
              <button
                type="button"
                onClick={() => setDeckPlatform("google")}
                className={`rounded-full px-4 py-1.5 transition-all ${
                  deckPlatform === "google"
                    ? "bg-white text-slate-950 shadow-sm"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                Google Wallet
              </button>
            </div>
          </div>

          <div
            className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3"
            style={{ perspective: "1200px" }}
          >
            {DECK_CARDS.map((card, idx) => {
              const Icon = card.icon;
              return (
                <motion.div
                  key={card.id}
                  initial={{ opacity: 0, y: 26 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.45, delay: idx * 0.06 }}
                  whileHover={{ y: -8, rotateX: 5, rotateY: -3 }}
                  className={`group flex flex-col justify-between rounded-3xl border ${card.ring} bg-white/[0.03] p-5 backdrop-blur-xl transition-all hover:bg-white/[0.05]`}
                >
                  <div>
                    <div className="mb-4 flex items-center justify-between">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold ${
                          card.live
                            ? "border border-emerald-400/35 bg-emerald-500/15 text-emerald-300"
                            : "border border-white/10 bg-white/5 text-slate-400"
                        }`}
                      >
                        {card.live && (
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                        )}
                        {card.badge}
                      </span>
                      <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                        {deckPlatform === "apple" ? "Apple Pass" : "Google Pass"}
                      </span>
                    </div>

                    {/* Mini Holographic Card Preview */}
                    <div
                      className={`relative overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br ${card.gradient} p-5 shadow-lg`}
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
                            <p className="text-[10px] uppercase tracking-widest text-white/60">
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
                                  ? "bg-emerald-400 text-slate-950 shadow-[0_0_12px_rgba(16,185,129,0.5)]"
                                  : "border border-dashed border-white/25 text-white/40"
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
                          <p className="mt-0.5 text-[11px] text-slate-300">
                            {card.detail}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="mt-5">
                      <h3 className="text-lg font-bold text-white">
                        {card.name}
                      </h3>
                      <p className="mt-1 text-sm text-slate-400">
                        {card.subtitle}
                      </p>
                    </div>
                  </div>

                  <Link
                    href="/start"
                    className={`mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold transition-all ${
                      card.live
                        ? "bg-white text-slate-950 hover:bg-cyan-100"
                        : "border border-white/15 bg-white/[0.04] text-slate-200 hover:bg-white/[0.1]"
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

      {/* SECTION 3: FINAL CONVERSION BANNER */}
      <section className="relative border-t border-white/10 py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.5 }}
            className="relative overflow-hidden rounded-[2rem] border border-white/15 bg-gradient-to-br from-indigo-500/15 via-slate-900/90 to-emerald-500/15 p-8 text-center shadow-[0_30px_90px_-20px_rgba(6,182,212,0.28)] backdrop-blur-2xl sm:p-14"
          >
            <div className="pointer-events-none absolute -left-20 -top-20 h-60 w-60 rounded-full bg-indigo-500/25 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-20 -right-20 h-60 w-60 rounded-full bg-emerald-500/20 blur-3xl" />

            <p className="relative text-xs font-semibold uppercase tracking-[0.22em] text-cyan-300">
              NextVisit — Digital loyalty cards in two minutes
            </p>
            <h2 className="relative mx-auto mt-4 max-w-2xl text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Ready to turn first-time visitors into{" "}
              <span className="bg-gradient-to-r from-white via-cyan-200 to-indigo-400 bg-clip-text text-transparent">
                everyday regulars?
              </span>
            </h2>
            <p className="relative mx-auto mt-4 max-w-xl text-sm text-slate-300 sm:text-base">
              Design your custom stamp card, print your counter QR, and start
              scanning passes in under two minutes.
            </p>

            <div className="relative mt-8 flex justify-center">
              <Link
                href="/start"
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400 px-8 py-4 text-sm font-bold text-slate-950 shadow-[0_0_36px_rgba(6,182,212,0.45)] transition-all hover:scale-[1.03] hover:brightness-110"
              >
                Launch Your Free Loyalty Card
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  );
}
