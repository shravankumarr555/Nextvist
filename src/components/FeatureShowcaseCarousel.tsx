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
  Share2,
  Star,
  UserPlus,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { StorefrontWalkByScene } from "./StorefrontWalkByScene";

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
    <section className="relative border-t border-[#E5E7EB] bg-[#F8F9FA] py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Heading & Progress Controls */}
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#0F766E]">
              Inside Every Pass
            </p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#111827] sm:text-4xl">
              A LOYALTY PASS THAT{" "}
              <span className="inline-block rounded-xl bg-[#0F766E] px-2.5 py-0.5 text-white">
                BRINGS THEM BACK.
              </span>
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono text-xs font-bold tracking-widest text-[#0F766E]">
              {activeSlide.counter}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => goTo(activeIndex - 1)}
                disabled={activeIndex === 0}
                aria-label="Previous feature slide"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E5E7EB] bg-[#FFFFFF] text-[#111827] transition-all hover:bg-[#F0FDFA] hover:text-[#0F766E] disabled:opacity-35"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => goTo(activeIndex + 1)}
                disabled={activeIndex === SLIDES.length - 1}
                aria-label="Next feature slide"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E5E7EB] bg-[#FFFFFF] text-[#111827] transition-all hover:bg-[#F0FDFA] hover:text-[#0F766E] disabled:opacity-35"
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
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#E5E7EB]">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      active
                        ? "w-full bg-[#0F766E]"
                        : completed
                        ? "w-full bg-[#0F766E]/45"
                        : "w-0 group-hover:w-1/2 group-hover:bg-[#0F766E]/30"
                    }`}
                  />
                </div>
                <p
                  className={`mt-2 hidden truncate text-[10px] font-bold uppercase tracking-wider sm:block ${
                    active
                      ? "text-[#0F766E]"
                      : "text-[#4B5563] group-hover:text-[#111827]"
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
              <div key={slide.id} className="w-full shrink-0 px-0.5">
                <div className="grid items-center gap-8 rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-6 shadow-sm lg:grid-cols-12 lg:p-10">
                  {/* Left Phone / Card Mockup */}
                  <div className="flex justify-center lg:col-span-6">
                    {idx === 0 && (
                      <div className="w-full max-w-[320px] rounded-3xl border border-[#0F766E]/25 bg-gradient-to-br from-[#0F766E] via-[#115E59] to-[#134E4A] p-5 text-white shadow-xl">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-xs font-extrabold text-[#0F766E] ring-4 ring-white/25">
                              NV
                            </span>
                            <div>
                              <p className="text-sm font-bold text-white">NextVisit Brew</p>
                              <p className="text-[10px] uppercase tracking-widest text-white/75">
                                Apple &amp; Google Wallet
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-[10px] uppercase tracking-widest text-white/75">
                              Stamps
                            </p>
                            <p className="font-mono text-sm font-bold">4/8</p>
                          </div>
                        </div>

                        <div className="mt-4 grid grid-cols-4 gap-2 rounded-2xl border border-white/15 bg-black/20 p-3">
                          {Array.from({ length: 8 }).map((_, s) => (
                            <div
                              key={s}
                              className={`flex aspect-square items-center justify-center rounded-full ${
                                s < 4
                                  ? "bg-white text-[#0F766E] shadow-sm"
                                  : "border border-dashed border-white/35 text-white/60"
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
                            <p className="text-[9px] uppercase tracking-widest text-white/75">
                              Reward
                            </p>
                            <p className="font-semibold">Flat White</p>
                          </div>
                          <div>
                            <p className="text-[9px] uppercase tracking-widest text-white/75">
                              To go
                            </p>
                            <p className="font-semibold">4 to go</p>
                          </div>
                          <div className="text-right">
                            <p className="text-[9px] uppercase tracking-widest text-white/75">
                              Member
                            </p>
                            <p className="font-semibold">Ana Silva</p>
                          </div>
                        </div>

                        <div className="mt-4 flex flex-col items-center rounded-2xl bg-white py-3 text-[#111827]">
                          <QRCodeSVG
                            value="nextvisit://demo/ana"
                            size={68}
                            bgColor="#FFFFFF"
                            fgColor="#111827"
                          />
                          <span className="mt-1 font-mono text-[10px] font-bold tracking-[0.2em]">
                            NV48AS
                          </span>
                        </div>
                      </div>
                    )}

                    {idx === 1 && (
                      <div className="w-full max-w-[310px] rounded-[2.4rem] border border-[#E5E7EB] bg-[#F8F9FA] p-5 text-[#111827] shadow-lg">
                        <div className="mx-auto h-1.5 w-16 rounded-full bg-[#E5E7EB]" />
                        <div className="mt-6 text-center">
                          <p className="text-xs font-medium text-[#4B5563]">
                            Monday, Today
                          </p>
                          <p className="mt-1 font-mono text-4xl font-bold tracking-tight text-[#111827]">
                            09:41
                          </p>
                        </div>

                        <div className="mt-7 rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-3.5 shadow-sm">
                          <div className="flex items-center justify-between text-[11px] text-[#0F766E]">
                            <span className="flex items-center gap-1.5 font-semibold">
                              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#0F766E] text-[9px] font-extrabold text-white">
                                NV
                              </span>
                              NextVisit
                            </span>
                            <span className="text-[#4B5563]">now</span>
                          </div>
                          <p className="mt-2 text-xs font-semibold leading-snug text-[#111827]">
                            Happy birthday, Ana. Your next flat white is on us.
                          </p>
                        </div>

                        <div className="mt-3 rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-3 text-[11px] text-[#4B5563]">
                          <div className="flex items-center gap-2">
                            <Bell className="h-3.5 w-3.5 text-[#0F766E]" />
                            <span>Auto win-back trigger · 30d inactive</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {idx === 2 && (
                      <StorefrontWalkByScene
                        compact
                        shopName="NextVisit Brew"
                        brandColor="#0F766E"
                        accentColor="#0F766E"
                        address="Indiranagar, Bengaluru"
                        walkByMessage="You're near NextVisit Brew. 2 stamps to go."
                      />
                    )}

                    {idx === 3 && (
                      <div className="w-full max-w-[310px] rounded-[2.4rem] border border-[#E5E7EB] bg-[#F8F9FA] p-5 text-[#111827] shadow-lg">
                        <div className="mx-auto h-1.5 w-16 rounded-full bg-[#E5E7EB]" />
                        <div className="mt-5 rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-4 shadow-sm">
                          <div className="flex items-center justify-between text-[11px] text-[#0F766E]">
                            <span className="font-semibold">NextVisit · Visit #2</span>
                            <span className="text-[#4B5563]">2m ago</span>
                          </div>
                          <p className="mt-2 text-xs font-semibold leading-snug text-[#111827]">
                            Thanks for coming in, Ana. Got a minute to review us on
                            Google?
                          </p>
                          <div className="mt-3 flex items-center gap-1 text-[#D97706]">
                            {Array.from({ length: 5 }).map((_, s) => (
                              <Star key={s} className="h-4 w-4 fill-[#D97706]" />
                            ))}
                          </div>
                        </div>

                        <div className="mt-4 rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-3.5 text-left">
                          <p className="text-[11px] font-semibold text-[#111827]">
                            Private feedback filter
                          </p>
                          <p className="mt-1 text-[11px] text-[#4B5563]">
                            4–5 stars go straight to Google Reviews. Lower ratings
                            open a private shop note first.
                          </p>
                        </div>
                      </div>
                    )}

                    {idx === 4 && (
                      <div className="w-full max-w-[320px] rounded-3xl border border-[#E5E7EB] bg-[#F8F9FA] p-5 text-[#111827] shadow-lg">
                        <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
                          <span className="text-xs font-bold uppercase tracking-wider text-[#0F766E]">
                            Pass Back · Referral
                          </span>
                          <UserPlus className="h-4 w-4 text-[#0F766E]" />
                        </div>

                        <div className="mt-4 rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-4">
                          <p className="text-xs font-semibold text-[#111827]">
                            Share your invite link
                          </p>
                          <p className="mt-1 text-[11px] text-[#4B5563]">
                            Give a friend their first bonus stamp—you get +1 stamp
                            too when they visit.
                          </p>

                          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] bg-[#F8F9FA] px-3 py-2">
                            <span className="truncate font-mono text-[11px] text-[#111827]">
                              nextvisit.co.in/r/ana-q7k2
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setCopiedInvite(true);
                                setTimeout(() => setCopiedInvite(false), 1800);
                              }}
                              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#0F766E] px-2.5 py-1 text-[10px] font-extrabold text-white hover:bg-[#115E59]"
                            >
                              <Share2 className="h-3 w-3" />
                              {copiedInvite ? "Copied" : "Share"}
                            </button>
                          </div>
                        </div>

                        <div className="mt-4 flex items-center justify-between text-xs text-[#4B5563]">
                          <span>Friends joined</span>
                          <span className="rounded-full bg-[#F0FDFA] px-2.5 py-0.5 font-mono font-bold text-[#0F766E]">
                            +2 bonus stamps earned
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Right Explanation */}
                  <div className="lg:col-span-6">
                    <span className="inline-flex items-center gap-2 rounded-full border border-[#0F766E]/20 bg-[#F0FDFA] px-3.5 py-1 font-mono text-xs font-extrabold tracking-widest text-[#0F766E]">
                      {slide.counter}
                    </span>
                    <h3 className="mt-4 text-2xl font-extrabold tracking-tight text-[#111827] sm:text-3xl">
                      {slide.label}
                    </h3>
                    <p className="mt-4 text-base leading-relaxed text-[#4B5563]">
                      {slide.caption}
                    </p>

                    <div className="mt-7 flex items-center gap-3">
                      {idx < SLIDES.length - 1 ? (
                        <button
                          type="button"
                          onClick={() => goTo(idx + 1)}
                          className="inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-[#F8F9FA] px-5 py-2.5 text-xs font-bold text-[#111827] transition-colors hover:bg-[#F0FDFA] hover:text-[#0F766E]"
                        >
                          Next: {SLIDES[idx + 1].label}
                          <ChevronRight className="h-3.5 w-3.5 text-[#0F766E]" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => goTo(0)}
                          className="inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-[#F8F9FA] px-5 py-2.5 text-xs font-bold text-[#111827] transition-colors hover:bg-[#F0FDFA] hover:text-[#0F766E]"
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
