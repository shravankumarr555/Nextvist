"use client";

import { useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Gift,
  MapPin,
  Share2,
  Star,
  UserPlus,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";

interface ShowcaseSlide {
  id: string;
  counter: string;
  label: string;
  caption: string;
}

const SLIDES: ShowcaseSlide[] = [
  {
    id: "stamp-card",
    counter: "1 OF 5",
    label: "LOYALTY STAMP CARD",
    caption:
      "A loyalty pass in Apple Wallet or Google Wallet, with your logo and colours. You add a stamp at each visit, and a full card earns the reward.",
  },
  {
    id: "lock-screen",
    counter: "2 OF 5",
    label: "LOCK SCREEN MESSAGES",
    caption:
      "Send an offer and it lands on their lock screen, with no app, email list or texts. Win-back and birthday messages go out on their own.",
  },
  {
    id: "nearby",
    counter: "3 OF 5",
    label: "NEARBY REMINDERS",
    caption:
      "Add your shop's address. When someone with your card walks past, the card can come up on their lock screen with your offer, on iPhone and Android.",
  },
  {
    id: "reviews",
    counter: "4 OF 5",
    label: "MORE GOOGLE REVIEWS",
    caption:
      "After the number of visits you choose, the card asks for a Google review with your link. Customers can also rate a visit privately, so a problem reaches you first.",
  },
  {
    id: "referral",
    counter: "5 OF 5",
    label: "BRING A FRIEND",
    caption:
      "Customers share an invite link from their card. When the friend joins and comes in, both of them get a bonus stamp.",
  },
];

export function FeatureShowcaseCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const activeSlide = SLIDES[activeIndex];

  function goTo(index: number) {
    const clamped = Math.max(0, Math.min(SLIDES.length - 1, index));
    setActiveIndex(clamped);
  }

  function handleTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = touchStartX.current - endX;
    if (diff > 40) goTo(activeIndex + 1);
    if (diff < -40) goTo(activeIndex - 1);
    touchStartX.current = null;
  }

  return (
    <section className="relative border-t border-white/10 py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Heading & Progress Controls */}
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-cyan-300">
              Inside Every Pass
            </p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              A LOYALTY PASS THAT{" "}
              <span className="bg-gradient-to-r from-white via-cyan-200 to-indigo-400 bg-clip-text text-transparent">
                BRINGS THEM BACK.
              </span>
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono text-xs font-semibold tracking-widest text-cyan-200">
              {activeSlide.counter}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => goTo(activeIndex - 1)}
                disabled={activeIndex === 0}
                aria-label="Previous feature slide"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-white transition-all hover:bg-white/15 disabled:opacity-35"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => goTo(activeIndex + 1)}
                disabled={activeIndex === SLIDES.length - 1}
                aria-label="Next feature slide"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-white transition-all hover:bg-white/15 disabled:opacity-35"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* 5 Progress Bars */}
        <div className="mt-6 grid grid-cols-5 gap-2">
          {SLIDES.map((slide, idx) => {
            const active = idx === activeIndex;
            const completed = idx < activeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => goTo(idx)}
                className="group text-left"
              >
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      active
                        ? "w-full bg-gradient-to-r from-cyan-400 to-emerald-400"
                        : completed
                        ? "w-full bg-white/45"
                        : "w-0 group-hover:w-1/2 group-hover:bg-white/25"
                    }`}
                  />
                </div>
                <p
                  className={`mt-2 hidden truncate text-[10px] font-semibold uppercase tracking-wider sm:block ${
                    active ? "text-cyan-200" : "text-slate-500 group-hover:text-slate-300"
                  }`}
                >
                  {slide.counter} · {slide.label}
                </p>
              </button>
            );
          })}
        </div>

        {/* Horizontal Carousel Viewport */}
        <div
          className="mt-8 overflow-hidden"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <motion.div
            animate={{ x: `-${activeIndex * 100}%` }}
            transition={{ type: "spring", stiffness: 260, damping: 28 }}
            className="flex"
          >
            {SLIDES.map((slide, idx) => (
              <div
                key={slide.id}
                className="w-full shrink-0 px-0.5"
              >
                <div className="grid items-center gap-8 rounded-[2rem] border border-white/10 bg-white/[0.03] p-6 backdrop-blur-xl lg:grid-cols-12 lg:p-10">
                  {/* Left Phone / Card Mockup */}
                  <div className="flex justify-center lg:col-span-6">
                    {idx === 0 && (
                      <div className="w-full max-w-[320px] rounded-3xl border border-emerald-400/35 bg-gradient-to-br from-[#14532D] via-[#0B2E22] to-[#06080F] p-5 text-white shadow-2xl">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-lime-300 text-xs font-extrabold text-slate-950 ring-4 ring-lime-300/25">
                              NV
                            </span>
                            <div>
                              <p className="text-sm font-bold">NextVisit Brew</p>
                              <p className="text-[10px] uppercase tracking-widest text-emerald-200/75">
                                Apple &amp; Google Wallet
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-[10px] uppercase tracking-widest text-emerald-200/75">
                              Stamps
                            </p>
                            <p className="font-mono text-sm font-bold">4/8</p>
                          </div>
                        </div>

                        <div className="mt-4 grid grid-cols-4 gap-2 rounded-2xl border border-white/15 bg-black/25 p-3">
                          {Array.from({ length: 8 }).map((_, s) => (
                            <div
                              key={s}
                              className={`flex aspect-square items-center justify-center rounded-full ${
                                s < 4
                                  ? "bg-lime-300 text-slate-950 shadow-sm"
                                  : "border border-dashed border-white/25 text-white/50"
                              }`}
                            >
                              {s < 4 ? (
                                <Check className="h-3.5 w-3.5 stroke-[2.75]" />
                              ) : s === 7 ? (
                                <Gift className="h-3.5 w-3.5" />
                              ) : (
                                <Coffee className="h-3.5 w-3.5 opacity-60" />
                              )}
                            </div>
                          ))}
                        </div>

                        <div className="mt-4 grid grid-cols-3 gap-2 text-left text-xs">
                          <div>
                            <p className="text-[9px] uppercase tracking-widest text-emerald-200/70">
                              Reward
                            </p>
                            <p className="font-semibold">Flat White</p>
                          </div>
                          <div>
                            <p className="text-[9px] uppercase tracking-widest text-emerald-200/70">
                              To go
                            </p>
                            <p className="font-semibold">4 to go</p>
                          </div>
                          <div className="text-right">
                            <p className="text-[9px] uppercase tracking-widest text-emerald-200/70">
                              Member
                            </p>
                            <p className="font-semibold">Ana Silva</p>
                          </div>
                        </div>

                        <div className="mt-4 flex flex-col items-center rounded-2xl bg-white py-3 text-slate-950">
                          <QRCodeSVG value="nextvisit://demo/ana" size={68} />
                          <span className="mt-1 font-mono text-[10px] font-bold tracking-[0.2em]">
                            NV48AS
                          </span>
                        </div>
                      </div>
                    )}

                    {idx === 1 && (
                      <div className="w-full max-w-[310px] rounded-[2.4rem] border border-white/20 bg-gradient-to-b from-slate-900 via-slate-950 to-black p-5 shadow-2xl">
                        <div className="mx-auto h-1.5 w-16 rounded-full bg-white/20" />
                        <div className="mt-6 text-center">
                          <p className="text-xs font-medium text-slate-400">
                            Monday, 14 December
                          </p>
                          <p className="mt-1 font-mono text-4xl font-bold tracking-tight text-white">
                            09:41
                          </p>
                        </div>

                        <div className="mt-7 rounded-2xl border border-cyan-400/35 bg-white/10 p-3.5 backdrop-blur-xl">
                          <div className="flex items-center justify-between text-[11px] text-cyan-200">
                            <span className="flex items-center gap-1.5 font-semibold">
                              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-emerald-400 text-[9px] font-bold text-slate-950">
                                NV
                              </span>
                              NextVisit
                            </span>
                            <span className="text-slate-400">now</span>
                          </div>
                          <p className="mt-2 text-xs font-semibold leading-snug text-white">
                            Happy birthday, Ana. Your next flat white is on us.
                          </p>
                        </div>

                        <div className="mt-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-[11px] text-slate-400">
                          <div className="flex items-center gap-2">
                            <Bell className="h-3.5 w-3.5 text-indigo-300" />
                            <span>Auto win-back trigger · 30d inactive</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {idx === 2 && (
                      <div className="relative w-full max-w-[320px] overflow-hidden rounded-3xl border border-cyan-400/30 bg-[#0B1220] p-5 shadow-2xl">
                        {/* Stylized Map Grid */}
                        <div className="relative h-56 overflow-hidden rounded-2xl border border-white/10 bg-[#0F1B2E]">
                          <div
                            className="absolute inset-0 opacity-30"
                            style={{
                              backgroundImage:
                                "linear-gradient(to right, rgba(56,189,248,0.25) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.25) 1px, transparent 1px)",
                              backgroundSize: "28px 28px",
                            }}
                          />
                          {/* Geofence Ring */}
                          <div className="absolute left-1/2 top-1/2 h-36 w-36 -translate-x-1/2 -translate-y-1/2 rounded-full border border-emerald-400/50 bg-emerald-400/10" />
                          <div className="absolute left-1/2 top-1/2 h-20 w-20 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full bg-emerald-400/20" />
                          <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center">
                            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-400 text-slate-950 shadow-[0_0_24px_rgba(16,185,129,0.8)]">
                              <MapPin className="h-5 w-5" />
                            </span>
                            <span className="mt-1 rounded-full bg-slate-950/90 px-2.5 py-0.5 text-[10px] font-bold text-white ring-1 ring-white/20">
                              Your Shop · 100m
                            </span>
                          </div>
                        </div>

                        <div className="mt-4 rounded-2xl border border-white/15 bg-white/[0.06] p-3">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                            Nearby Pass Alert · iPhone &amp; Android
                          </p>
                          <p className="mt-1 text-xs font-medium text-white">
                            You&apos;re near NextVisit. 2 stamps to go for your reward!
                          </p>
                        </div>
                      </div>
                    )}

                    {idx === 3 && (
                      <div className="w-full max-w-[310px] rounded-[2.4rem] border border-white/20 bg-gradient-to-b from-slate-900 via-slate-950 to-black p-5 shadow-2xl">
                        <div className="mx-auto h-1.5 w-16 rounded-full bg-white/20" />
                        <div className="mt-5 rounded-2xl border border-amber-300/35 bg-white/10 p-4 backdrop-blur-xl">
                          <div className="flex items-center justify-between text-[11px] text-amber-200">
                            <span className="font-semibold">NextVisit · Visit #3</span>
                            <span className="text-slate-400">2m ago</span>
                          </div>
                          <p className="mt-2 text-xs font-semibold leading-snug text-white">
                            Thanks for coming in, Ana. Got a minute to review us on Google?
                          </p>
                          <div className="mt-3 flex items-center gap-1 text-amber-300">
                            {Array.from({ length: 5 }).map((_, s) => (
                              <Star key={s} className="h-4 w-4 fill-amber-300" />
                            ))}
                          </div>
                        </div>

                        <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 text-left">
                          <p className="text-[11px] font-semibold text-white">
                            Private feedback filter
                          </p>
                          <p className="mt-1 text-[11px] text-slate-400">
                            4–5 stars go straight to Google Reviews. Lower ratings open
                            a private shop note first.
                          </p>
                        </div>
                      </div>
                    )}

                    {idx === 4 && (
                      <div className="w-full max-w-[320px] rounded-3xl border border-indigo-400/35 bg-slate-900 p-5 text-white shadow-2xl">
                        <div className="flex items-center justify-between border-b border-white/10 pb-3">
                          <span className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                            Pass Back · Referral
                          </span>
                          <UserPlus className="h-4 w-4 text-emerald-400" />
                        </div>

                        <div className="mt-4 rounded-2xl border border-white/15 bg-white/[0.04] p-4">
                          <p className="text-xs font-semibold text-white">
                            Share your invite link
                          </p>
                          <p className="mt-1 text-[11px] text-slate-400">
                            Give a friend their first bonus stamp—you get +1 stamp too
                            when they visit.
                          </p>

                          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-black/40 px-3 py-2">
                            <span className="truncate font-mono text-[11px] text-cyan-200">
                              nextvisit.app/r/ana-q7k2
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setCopiedInvite(true);
                                setTimeout(() => setCopiedInvite(false), 1800);
                              }}
                              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-slate-950"
                            >
                              <Share2 className="h-3 w-3" />
                              {copiedInvite ? "Copied" : "Share"}
                            </button>
                          </div>
                        </div>

                        <div className="mt-4 flex items-center justify-between text-xs text-slate-300">
                          <span>Friends joined</span>
                          <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-mono font-bold text-emerald-300">
                            +2 bonus stamps earned
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Right Explanation */}
                  <div className="lg:col-span-6">
                    <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-3.5 py-1 font-mono text-xs font-bold tracking-widest text-cyan-200">
                      {slide.counter}
                    </span>
                    <h3 className="mt-4 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                      {slide.label}
                    </h3>
                    <p className="mt-4 text-base leading-relaxed text-slate-300">
                      {slide.caption}
                    </p>

                    <div className="mt-7 flex items-center gap-3">
                      {idx < SLIDES.length - 1 ? (
                        <button
                          type="button"
                          onClick={() => goTo(idx + 1)}
                          className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/15"
                        >
                          Next: {SLIDES[idx + 1].label}
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => goTo(0)}
                          className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/15"
                        >
                          Back to 1 OF 5
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </motion.div>
        </div>
      </div>
    </section>
  );
}
