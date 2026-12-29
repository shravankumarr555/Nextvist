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
    <section className="relative border-t border-[#6B587C]/35 bg-[#2C2830] py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Heading & Progress Controls */}
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#C5BCD0]">
              Inside Every Pass
            </p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#F8F7FA] sm:text-4xl">
              A LOYALTY PASS THAT{" "}
              <span className="inline-block rounded-xl bg-[#F3BF4C] px-2.5 py-0.5 text-[#2C2830]">
                BRINGS THEM BACK.
              </span>
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono text-xs font-bold tracking-widest text-[#F3BF4C]">
              {activeSlide.counter}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => goTo(activeIndex - 1)}
                disabled={activeIndex === 0}
                aria-label="Previous feature slide"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[#6B587C]/60 bg-[#362F3D] text-[#F8F7FA] transition-all hover:bg-[#6B587C] disabled:opacity-35"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => goTo(activeIndex + 1)}
                disabled={activeIndex === SLIDES.length - 1}
                aria-label="Next feature slide"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[#6B587C]/60 bg-[#362F3D] text-[#F8F7FA] transition-all hover:bg-[#6B587C] disabled:opacity-35"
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
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#6B587C]/35">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      active
                        ? "w-full bg-[#F3BF4C]"
                        : completed
                        ? "w-full bg-[#6B587C]"
                        : "w-0 group-hover:w-1/2 group-hover:bg-[#6B587C]/60"
                    }`}
                  />
                </div>
                <p
                  className={`mt-2 hidden truncate text-[10px] font-bold uppercase tracking-wider sm:block ${
                    active
                      ? "text-[#F3BF4C]"
                      : "text-[#C5BCD0] group-hover:text-[#F8F7FA]"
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
                <div className="grid items-center gap-8 rounded-3xl border border-[#6B587C]/50 bg-[#362F3D] p-6 shadow-xl lg:grid-cols-12 lg:p-10">
                  {/* Left Phone / Card Mockup */}
                  <div className="flex justify-center lg:col-span-6">
                    {idx === 0 && (
                      <div className="w-full max-w-[320px] rounded-3xl border border-[#F3BF4C]/25 bg-gradient-to-br from-[#7B668E] via-[#6B587C] to-[#2C2830] p-5 text-[#F8F7FA] shadow-xl">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F3BF4C] text-xs font-extrabold text-[#2C2830] ring-4 ring-[#F3BF4C]/25">
                              NV
                            </span>
                            <div>
                              <p className="text-sm font-bold text-[#F8F7FA]">NextVisit Brew</p>
                              <p className="text-[10px] uppercase tracking-widest text-[#C5BCD0]">
                                Apple &amp; Google Wallet
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-[10px] uppercase tracking-widest text-[#C5BCD0]">
                              Stamps
                            </p>
                            <p className="font-mono text-sm font-bold">4/8</p>
                          </div>
                        </div>

                        <div className="mt-4 grid grid-cols-4 gap-2 rounded-2xl border border-[#F3BF4C]/20 bg-[#2C2830]/60 p-3">
                          {Array.from({ length: 8 }).map((_, s) => (
                            <div
                              key={s}
                              className={`flex aspect-square items-center justify-center rounded-full ${
                                s < 4
                                  ? "bg-[#F3BF4C] text-[#2C2830] shadow-sm"
                                  : "border border-dashed border-[#C5BCD0]/35 text-[#C5BCD0]/60"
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
                            <p className="text-[9px] uppercase tracking-widest text-[#C5BCD0]">
                              Reward
                            </p>
                            <p className="font-semibold">Flat White</p>
                          </div>
                          <div>
                            <p className="text-[9px] uppercase tracking-widest text-[#C5BCD0]">
                              To go
                            </p>
                            <p className="font-semibold">4 to go</p>
                          </div>
                          <div className="text-right">
                            <p className="text-[9px] uppercase tracking-widest text-[#C5BCD0]">
                              Member
                            </p>
                            <p className="font-semibold">Ana Silva</p>
                          </div>
                        </div>

                        <div className="mt-4 flex flex-col items-center rounded-2xl bg-[#F8F7FA] py-3 text-[#2C2830]">
                          <QRCodeSVG
                            value="nextvisit://demo/ana"
                            size={68}
                            bgColor="#F8F7FA"
                            fgColor="#2C2830"
                          />
                          <span className="mt-1 font-mono text-[10px] font-bold tracking-[0.2em]">
                            NV48AS
                          </span>
                        </div>
                      </div>
                    )}

                    {idx === 1 && (
                      <div className="w-full max-w-[310px] rounded-[2.4rem] border border-[#6B587C]/70 bg-[#2C2830] p-5 text-[#F8F7FA] shadow-2xl">
                        <div className="mx-auto h-1.5 w-16 rounded-full bg-white/20" />
                        <div className="mt-6 text-center">
                          <p className="text-xs font-medium text-[#C5BCD0]">
                            Monday, Today
                          </p>
                          <p className="mt-1 font-mono text-4xl font-bold tracking-tight text-[#F8F7FA]">
                            09:41
                          </p>
                        </div>

                        <div className="mt-7 rounded-2xl border border-[#F3BF4C]/35 bg-[#6B587C]/50 p-3.5 backdrop-blur-xl">
                          <div className="flex items-center justify-between text-[11px] text-[#F3BF4C]">
                            <span className="flex items-center gap-1.5 font-semibold">
                              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#F3BF4C] text-[9px] font-extrabold text-[#2C2830]">
                                NV
                              </span>
                              NextVisit
                            </span>
                            <span className="text-[#C5BCD0]">now</span>
                          </div>
                          <p className="mt-2 text-xs font-semibold leading-snug text-[#F8F7FA]">
                            Happy birthday, Ana. Your next flat white is on us.
                          </p>
                        </div>

                        <div className="mt-3 rounded-2xl border border-[#6B587C]/45 bg-[#6B587C]/20 p-3 text-[11px] text-[#C5BCD0]">
                          <div className="flex items-center gap-2">
                            <Bell className="h-3.5 w-3.5 text-[#F3BF4C]" />
                            <span>Auto win-back trigger · 30d inactive</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {idx === 2 && (
                      <StorefrontWalkByScene
                        compact
                        shopName="NextVisit Brew"
                        brandColor="#6B587C"
                        accentColor="#F3BF4C"
                        address="Indiranagar, Bengaluru"
                        walkByMessage="You're near NextVisit Brew. 2 stamps to go."
                      />
                    )}

                    {idx === 3 && (
                      <div className="w-full max-w-[310px] rounded-[2.4rem] border border-[#6B587C]/70 bg-[#2C2830] p-5 text-[#F8F7FA] shadow-2xl">
                        <div className="mx-auto h-1.5 w-16 rounded-full bg-white/20" />
                        <div className="mt-5 rounded-2xl border border-[#F3BF4C]/40 bg-[#6B587C]/50 p-4 backdrop-blur-xl">
                          <div className="flex items-center justify-between text-[11px] text-[#F3BF4C]">
                            <span className="font-semibold">NextVisit · Visit #2</span>
                            <span className="text-[#C5BCD0]">2m ago</span>
                          </div>
                          <p className="mt-2 text-xs font-semibold leading-snug text-[#F8F7FA]">
                            Thanks for coming in, Ana. Got a minute to review us on
                            Google?
                          </p>
                          <div className="mt-3 flex items-center gap-1 text-[#F3BF4C]">
                            {Array.from({ length: 5 }).map((_, s) => (
                              <Star key={s} className="h-4 w-4 fill-[#F3BF4C]" />
                            ))}
                          </div>
                        </div>

                        <div className="mt-4 rounded-2xl border border-[#6B587C]/45 bg-[#6B587C]/20 p-3.5 text-left">
                          <p className="text-[11px] font-semibold text-[#F8F7FA]">
                            Private feedback filter
                          </p>
                          <p className="mt-1 text-[11px] text-[#C5BCD0]">
                            4–5 stars go straight to Google Reviews. Lower ratings
                            open a private shop note first.
                          </p>
                        </div>
                      </div>
                    )}

                    {idx === 4 && (
                      <div className="w-full max-w-[320px] rounded-3xl border border-[#6B587C]/70 bg-[#2C2830] p-5 text-[#F8F7FA] shadow-2xl">
                        <div className="flex items-center justify-between border-b border-[#6B587C]/40 pb-3">
                          <span className="text-xs font-bold uppercase tracking-wider text-[#F3BF4C]">
                            Pass Back · Referral
                          </span>
                          <UserPlus className="h-4 w-4 text-[#F3BF4C]" />
                        </div>

                        <div className="mt-4 rounded-2xl border border-[#6B587C]/45 bg-[#6B587C]/25 p-4">
                          <p className="text-xs font-semibold text-[#F8F7FA]">
                            Share your invite link
                          </p>
                          <p className="mt-1 text-[11px] text-[#C5BCD0]">
                            Give a friend their first bonus stamp—you get +1 stamp
                            too when they visit.
                          </p>

                          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[#6B587C]/50 bg-[#2C2830] px-3 py-2">
                            <span className="truncate font-mono text-[11px] text-[#F8F7FA]">
                              nextvisit.co.in/r/ana-q7k2
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setCopiedInvite(true);
                                setTimeout(() => setCopiedInvite(false), 1800);
                              }}
                              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#F3BF4C] px-2.5 py-1 text-[10px] font-extrabold text-[#2C2830]"
                            >
                              <Share2 className="h-3 w-3" />
                              {copiedInvite ? "Copied" : "Share"}
                            </button>
                          </div>
                        </div>

                        <div className="mt-4 flex items-center justify-between text-xs text-[#C5BCD0]">
                          <span>Friends joined</span>
                          <span className="rounded-full bg-[#F3BF4C]/20 px-2.5 py-0.5 font-mono font-bold text-[#F3BF4C]">
                            +2 bonus stamps earned
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Right Explanation */}
                  <div className="lg:col-span-6">
                    <span className="inline-flex items-center gap-2 rounded-full border border-[#F3BF4C]/35 bg-[#6B587C]/45 px-3.5 py-1 font-mono text-xs font-extrabold tracking-widest text-[#F3BF4C]">
                      {slide.counter}
                    </span>
                    <h3 className="mt-4 text-2xl font-extrabold tracking-tight text-[#F8F7FA] sm:text-3xl">
                      {slide.label}
                    </h3>
                    <p className="mt-4 text-base leading-relaxed text-[#C5BCD0]">
                      {slide.caption}
                    </p>

                    <div className="mt-7 flex items-center gap-3">
                      {idx < SLIDES.length - 1 ? (
                        <button
                          type="button"
                          onClick={() => goTo(idx + 1)}
                          className="inline-flex items-center gap-2 rounded-full border border-[#6B587C]/65 bg-[#2C2830] px-5 py-2.5 text-xs font-bold text-[#F8F7FA] transition-colors hover:bg-[#6B587C]"
                        >
                          Next: {SLIDES[idx + 1].label}
                          <ChevronRight className="h-3.5 w-3.5 text-[#F3BF4C]" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => goTo(0)}
                          className="inline-flex items-center gap-2 rounded-full border border-[#6B587C]/65 bg-[#2C2830] px-5 py-2.5 text-xs font-bold text-[#F8F7FA] transition-colors hover:bg-[#6B587C]"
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
