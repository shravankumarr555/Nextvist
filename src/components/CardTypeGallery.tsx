"use client";

import { motion } from "framer-motion";
import { ArrowRight, Award, Coins, Layers, Ticket, Wallet } from "lucide-react";
import { WalletPassMockup } from "./WalletPassMockup";

interface CardTypeGalleryProps {
  onSelectStamps: () => void;
}

export function CardTypeGallery({ onSelectStamps }: CardTypeGalleryProps) {
  return (
    <div
      id="templates"
      className="grid gap-6 md:grid-cols-2 lg:grid-cols-3"
      style={{ perspective: "1200px" }}
    >
      {/* 1. Stamps Card (Active MVP) */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        whileHover={{ y: -8, rotateX: 3 }}
        className="group flex flex-col justify-between rounded-3xl border border-emerald-400/40 bg-white/[0.05] p-5 shadow-[0_24px_60px_-20px_rgba(16,185,129,0.28)] backdrop-blur-xl transition-colors hover:border-emerald-300/70"
      >
        <div>
          <div className="mb-4 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Ready now
            </span>
            <span className="text-xs font-medium text-cyan-200/80">
              Most popular
            </span>
          </div>

          <WalletPassMockup
            shopName="NextVisit"
            brandColor="#0F172A"
            stampsRequired={8}
            currentStamps={3}
            rewardTitle="Free Coffee"
            memberName="Alex Rivera"
            memberCode="Q7K2ZD"
            compact
          />

          <div className="mt-5">
            <h3 className="text-lg font-bold tracking-tight text-white">
              Stamps Card
            </h3>
            <p className="mt-1 text-sm text-slate-400">
              Classic &ldquo;Buy X, get 1 free&rdquo; visual punch card with instant
              wallet updates.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onSelectStamps}
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400 px-5 py-3 text-sm font-bold text-slate-950 shadow-[0_0_24px_rgba(6,182,212,0.35)] transition-all hover:brightness-110 active:scale-[0.99]"
        >
          Choose this card
          <ArrowRight className="h-4 w-4" />
        </button>
      </motion.div>

      {/* 2. Points Card (Coming Soon) */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.06 }}
        whileHover={{ y: -6, rotateX: 3 }}
        className="flex flex-col justify-between rounded-3xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur-xl transition-colors hover:border-white/25"
      >
        <div>
          <div className="mb-4 flex items-center justify-between">
            <span className="inline-flex items-center rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-300">
              Coming Soon
            </span>
            <Coins className="h-4 w-4 text-slate-400" />
          </div>

          <div className="rounded-3xl border border-indigo-400/25 bg-gradient-to-br from-[#1E3A8A] to-slate-900 p-5 text-white shadow-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-xs font-bold">
                  NV
                </div>
                <div>
                  <p className="text-sm font-semibold">NextVisit Points</p>
                  <p className="text-[10px] uppercase tracking-widest text-white/70">
                    Points Wallet
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold">
                10 pts / $1
              </span>
            </div>

            <div className="mt-6 rounded-2xl bg-white/10 p-4">
              <p className="text-[10px] uppercase tracking-widest text-white/70">
                Points balance
              </p>
              <p className="mt-1 font-mono text-3xl font-bold">420 pts</p>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/20">
                <div className="h-full w-3/4 rounded-full bg-cyan-300" />
              </div>
              <p className="mt-2 text-xs text-white/80">
                80 pts away from $10 voucher
              </p>
            </div>
          </div>

          <div className="mt-5">
            <h3 className="text-lg font-bold tracking-tight text-white">
              Points Card
            </h3>
            <p className="mt-1 text-sm text-slate-400">
              Earn points per dollar spent and unlock flexible catalog rewards.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled
          className="mt-5 w-full cursor-not-allowed rounded-full border border-white/10 bg-white/[0.03] px-5 py-3 text-sm font-semibold text-slate-500"
        >
          Coming Soon
        </button>
      </motion.div>

      {/* 3. Tiered Membership (Coming Soon) */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.12 }}
        whileHover={{ y: -6, rotateX: 3 }}
        className="flex flex-col justify-between rounded-3xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur-xl transition-colors hover:border-white/25"
      >
        <div>
          <div className="mb-4 flex items-center justify-between">
            <span className="inline-flex items-center rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-300">
              Coming Soon
            </span>
            <Award className="h-4 w-4 text-slate-400" />
          </div>

          <div className="rounded-3xl border border-emerald-400/25 bg-gradient-to-br from-[#064E3B] to-slate-900 p-5 text-white shadow-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-xs font-bold">
                  NV
                </div>
                <div>
                  <p className="text-sm font-semibold">NextVisit VIP</p>
                  <p className="text-[10px] uppercase tracking-widest text-white/70">
                    VIP Club
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-amber-300 px-2.5 py-0.5 text-[11px] font-bold text-slate-950">
                GOLD
              </span>
            </div>

            <div className="mt-6 rounded-2xl bg-white/10 p-4">
              <p className="text-[10px] uppercase tracking-widest text-white/70">
                Active perks
              </p>
              <p className="mt-1 text-base font-semibold">
                15% off + Priority Pickup
              </p>
              <p className="mt-3 text-xs text-white/75">
                Member #VIP-0842 · Renews Dec 2026
              </p>
            </div>
          </div>

          <div className="mt-5">
            <h3 className="text-lg font-bold tracking-tight text-white">
              Tiered Membership
            </h3>
            <p className="mt-1 text-sm text-slate-400">
              Bronze, Silver, and Gold VIP levels that automatically unlock perks.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled
          className="mt-5 w-full cursor-not-allowed rounded-full border border-white/10 bg-white/[0.03] px-5 py-3 text-sm font-semibold text-slate-500"
        >
          Coming Soon
        </button>
      </motion.div>

      {/* 4. Prepaid Balance (Coming Soon) */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.18 }}
        whileHover={{ y: -6, rotateX: 3 }}
        className="flex flex-col justify-between rounded-3xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur-xl transition-colors hover:border-white/25"
      >
        <div>
          <div className="mb-4 flex items-center justify-between">
            <span className="inline-flex items-center rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-300">
              Coming Soon
            </span>
            <Wallet className="h-4 w-4 text-slate-400" />
          </div>

          <div className="rounded-3xl border border-orange-400/25 bg-gradient-to-br from-[#9A3412] to-slate-900 p-5 text-white shadow-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-xs font-bold">
                  NV
                </div>
                <div>
                  <p className="text-sm font-semibold">NextVisit Gift</p>
                  <p className="text-[10px] uppercase tracking-widest text-white/70">
                    Stored Value
                  </p>
                </div>
              </div>
              <span className="text-xs font-medium text-white/80">Gift</span>
            </div>

            <div className="mt-6 rounded-2xl bg-white/10 p-4">
              <p className="text-[10px] uppercase tracking-widest text-white/70">
                Available credit
              </p>
              <p className="mt-1 font-mono text-3xl font-bold">$35.00</p>
              <p className="mt-2 text-xs text-white/80">
                Top up in-store for +10% bonus credit
              </p>
            </div>
          </div>

          <div className="mt-5">
            <h3 className="text-lg font-bold tracking-tight text-white">
              Prepaid Balance
            </h3>
            <p className="mt-1 text-sm text-slate-400">
              Digital gift cards and prepaid tabs with bonus reload incentives.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled
          className="mt-5 w-full cursor-not-allowed rounded-full border border-white/10 bg-white/[0.03] px-5 py-3 text-sm font-semibold text-slate-500"
        >
          Coming Soon
        </button>
      </motion.div>

      {/* 5. Multi-Visit Pack (Coming Soon) */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.24 }}
        whileHover={{ y: -6, rotateX: 3 }}
        className="flex flex-col justify-between rounded-3xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur-xl transition-colors hover:border-white/25"
      >
        <div>
          <div className="mb-4 flex items-center justify-between">
            <span className="inline-flex items-center rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-300">
              Coming Soon
            </span>
            <Layers className="h-4 w-4 text-slate-400" />
          </div>

          <div className="rounded-3xl border border-cyan-400/25 bg-gradient-to-br from-[#334155] to-slate-900 p-5 text-white shadow-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-xs font-bold">
                  NV
                </div>
                <div>
                  <p className="text-sm font-semibold">NextVisit Studio</p>
                  <p className="text-[10px] uppercase tracking-widest text-white/70">
                    Class Pack
                  </p>
                </div>
              </div>
              <span className="font-mono text-xs font-semibold">10-PACK</span>
            </div>

            <div className="mt-6 rounded-2xl bg-white/10 p-4">
              <p className="text-[10px] uppercase tracking-widest text-white/70">
                Remaining sessions
              </p>
              <p className="mt-1 font-mono text-3xl font-bold">4 / 10</p>
              <p className="mt-2 text-xs text-white/80">
                Valid for Pilates &amp; Reformer classes
              </p>
            </div>
          </div>

          <div className="mt-5">
            <h3 className="text-lg font-bold tracking-tight text-white">
              Multi-Visit Pack
            </h3>
            <p className="mt-1 text-sm text-slate-400">
              Pre-sold bundles of 5, 10, or 20 visits for studios, salons, and washes.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled
          className="mt-5 w-full cursor-not-allowed rounded-full border border-white/10 bg-white/[0.03] px-5 py-3 text-sm font-semibold text-slate-500"
        >
          Coming Soon
        </button>
      </motion.div>

      {/* 6. Digital Coupon (Coming Soon) */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.3 }}
        whileHover={{ y: -6, rotateX: 3 }}
        className="flex flex-col justify-between rounded-3xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur-xl transition-colors hover:border-white/25"
      >
        <div>
          <div className="mb-4 flex items-center justify-between">
            <span className="inline-flex items-center rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-300">
              Coming Soon
            </span>
            <Ticket className="h-4 w-4 text-slate-400" />
          </div>

          <div className="rounded-3xl border border-fuchsia-400/25 bg-gradient-to-br from-[#831843] to-slate-900 p-5 text-white shadow-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-xs font-bold">
                  NV
                </div>
                <div>
                  <p className="text-sm font-semibold">NextVisit Offer</p>
                  <p className="text-[10px] uppercase tracking-widest text-white/70">
                    One-time Offer
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold">
                ACTIVE
              </span>
            </div>

            <div className="mt-6 rounded-2xl border border-dashed border-white/30 bg-white/10 p-4">
              <p className="font-mono text-3xl font-bold">20% OFF</p>
              <p className="mt-1 text-xs text-white/85">
                Show at register on your next weekend order
              </p>
            </div>
          </div>

          <div className="mt-5">
            <h3 className="text-lg font-bold tracking-tight text-white">
              Digital Coupon
            </h3>
            <p className="mt-1 text-sm text-slate-400">
              Single-use promotional wallet vouchers with automatic expiration.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled
          className="mt-5 w-full cursor-not-allowed rounded-full border border-white/10 bg-white/[0.03] px-5 py-3 text-sm font-semibold text-slate-500"
        >
          Coming Soon
        </button>
      </motion.div>
    </div>
  );
}
