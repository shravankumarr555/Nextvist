"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Building2, Check, ShieldCheck, Sparkles } from "lucide-react";

const GROWTH_FEATURES = [
  "Unlimited stamps & customers",
  "Apple Wallet & Google Wallet passes",
  "Lock-screen messages on every stamp",
  "Birthday & win-back autopilot",
  "Printable counter QR posters",
  "Smart Google review booster",
];

const STARTER_FEATURES = [
  "First 100 stamps free",
  "1 business location included",
  "Apple Wallet & Google Wallet preview",
  "Printable counter QR poster",
  "No credit or debit card required",
];

export function PricingClient() {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">(
    "monthly"
  );

  const isYearly = billingCycle === "yearly";

  return (
    <div className="space-y-8">
      {/* Monthly / Yearly Toggle */}
      <div className="flex flex-col items-start justify-between gap-4 rounded-3xl border border-[#6B587C]/55 bg-[#362F3D] p-5 sm:flex-row sm:items-center sm:px-7">
        <div>
          <p className="text-sm font-extrabold text-[#F8F7FA]">
            Choose your billing cycle
          </p>
          <p className="text-xs text-[#C5BCD0]">
            All prices are in Indian Rupees (INR). UPI, debit cards, and credit
            cards accepted via Razorpay.
          </p>
        </div>

        <div
          role="group"
          aria-label="Billing cycle"
          className="inline-flex items-center rounded-full border border-[#6B587C]/50 bg-[#2C2830] p-1"
        >
          <button
            type="button"
            onClick={() => setBillingCycle("monthly")}
            className={`rounded-full px-4 py-2 text-xs font-extrabold transition-all ${
              !isYearly
                ? "bg-[#F3BF4C] text-[#2C2830] shadow-xs"
                : "text-[#C5BCD0] hover:text-[#F8F7FA]"
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setBillingCycle("yearly")}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold transition-all ${
              isYearly
                ? "bg-[#F3BF4C] text-[#2C2830] shadow-xs"
                : "text-[#C5BCD0] hover:text-[#F8F7FA]"
            }`}
          >
            <span>Yearly</span>
            <span className="rounded-full bg-[#6B587C] px-2 py-0.5 text-[10px] font-extrabold text-[#F3BF4C]">
              Save 25%
            </span>
          </button>
        </div>
      </div>

      {/* Main Plan Cards */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Starter Plan */}
        <div className="flex flex-col justify-between rounded-3xl border border-[#6B587C]/55 bg-[#362F3D] p-7 shadow-xl sm:p-8">
          <div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#C5BCD0]">
                Starter Plan
              </span>
              <span className="rounded-full border border-[#6B587C]/55 bg-[#2C2830] px-3 py-1 text-[11px] font-bold text-[#F3BF4C]">
                Free to start
              </span>
            </div>

            <div className="mt-5 flex items-baseline gap-2">
              <span className="text-4xl font-extrabold tracking-tight text-[#F8F7FA] sm:text-5xl">
                ₹0
              </span>
              <span className="text-sm font-medium text-[#C5BCD0]">
                / first 100 stamps
              </span>
            </div>
            <p className="mt-2 text-sm text-[#C5BCD0]">
              First 100 stamps free, 1 location, no card required. Ideal for
              testing NextVisit at your counter.
            </p>

            <ul className="mt-6 space-y-3 border-t border-[#6B587C]/40 pt-6">
              {STARTER_FEATURES.map((feature) => (
                <li
                  key={feature}
                  className="flex items-start gap-2.5 text-sm text-[#F8F7FA]"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#6B587C]/55 text-[#F3BF4C]">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </div>

          <Link
            href="/start"
            className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#6B587C] bg-[#2C2830] px-6 py-3.5 text-sm font-extrabold text-[#F8F7FA] transition-colors hover:bg-[#6B587C]"
          >
            Start Free with 100 Stamps
            <ArrowRight className="h-4 w-4 text-[#F3BF4C]" />
          </Link>
        </div>

        {/* Growth Plan */}
        <div className="relative flex flex-col justify-between overflow-hidden rounded-3xl border border-[#F3BF4C]/35 bg-gradient-to-br from-[#6B587C] via-[#594769] to-[#2C2830] p-7 text-[#F8F7FA] shadow-2xl sm:p-8">
          <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[#F3BF4C]/18 blur-3xl" />

          <div className="relative">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[#F3BF4C]">
                <Sparkles className="h-3.5 w-3.5" />
                {isYearly ? "Growth Plan (Yearly)" : "Growth Plan (Monthly)"}
              </span>
              <span className="rounded-full bg-[#F3BF4C] px-3 py-1 text-[11px] font-extrabold text-[#2C2830]">
                {isYearly ? "Save 25%" : "Intro Offer"}
              </span>
            </div>

            {isYearly ? (
              <div className="mt-5">
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-extrabold tracking-tight text-[#F8F7FA] sm:text-5xl">
                    ₹4,499
                  </span>
                  <span className="text-sm font-medium text-[#C5BCD0]">
                    / year
                  </span>
                </div>
                <p className="mt-2 text-sm text-[#C5BCD0]">
                  Save 25% — billed annually, UPI &amp; cards accepted. Prefer
                  monthly?{" "}
                  <button
                    type="button"
                    onClick={() => setBillingCycle("monthly")}
                    className="font-semibold text-[#F3BF4C] underline underline-offset-4"
                  >
                    ₹299/month intro, then ₹499/month
                  </button>
                  .
                </p>
              </div>
            ) : (
              <div className="mt-5">
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span className="text-4xl font-extrabold tracking-tight text-[#F8F7FA] sm:text-5xl">
                    ₹299
                  </span>
                  <span className="text-sm font-medium text-[#C5BCD0]">
                    / month
                  </span>
                  <span className="rounded-full border border-[#F3BF4C]/30 bg-[#2C2830]/55 px-2.5 py-0.5 text-xs font-semibold text-[#F8F7FA]">
                    Introductory offer for first 3 months
                  </span>
                </div>
                <p className="mt-2 text-sm text-[#C5BCD0]">
                  Then <strong className="text-[#F8F7FA]">₹499/month</strong>{" "}
                  standard rate. Or switch to{" "}
                  <button
                    type="button"
                    onClick={() => setBillingCycle("yearly")}
                    className="font-semibold text-[#F3BF4C] underline underline-offset-4"
                  >
                    ₹4,499/year (save 25%)
                  </button>
                  .
                </p>
              </div>
            )}

            <ul className="mt-6 space-y-3 border-t border-white/15 pt-6">
              {GROWTH_FEATURES.map((feature) => (
                <li
                  key={feature}
                  className="flex items-start gap-2.5 text-sm text-[#F8F7FA]"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F3BF4C] text-[#2C2830]">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="relative mt-8 space-y-3">
            <Link
              href="/start"
              className="btn-3d-gold inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-extrabold"
            >
              Create Your Loyalty Card
              <ArrowRight className="h-4 w-4" />
            </Link>
            <p className="flex items-center justify-center gap-1.5 text-center text-xs text-[#C5BCD0]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#F3BF4C]" />
              Cancel anytime · 7-day refund window for eligible first-time plans
            </p>
          </div>
        </div>
      </div>

      {/* Extra Branch Add-on */}
      <div className="flex flex-col justify-between gap-5 rounded-3xl border border-[#6B587C]/55 bg-[#362F3D] p-6 sm:flex-row sm:items-center sm:p-8">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#6B587C] text-[#F3BF4C]">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#F3BF4C]">
              Multi-Location Add-on
            </p>
            <h2 className="mt-1 text-xl font-extrabold text-[#F8F7FA]">
              Extra Branch Add-on — ₹299/month per additional location
            </h2>
            <p className="mt-1 text-sm text-[#C5BCD0]">
              Run the same loyalty card across multiple cafes, salons, or retail
              outlets with separate counter QR codes and branch-level staff
              scanning.
            </p>
          </div>
        </div>

        <Link
          href="/start"
          className="btn-3d-gold inline-flex shrink-0 items-center justify-center gap-2 rounded-full px-5 py-3 text-xs font-extrabold"
        >
          Get Started
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Transparent Billing Note */}
      <div className="rounded-2xl border border-[#6B587C]/45 bg-[#362F3D] px-5 py-4 text-xs leading-relaxed text-[#C5BCD0]">
        All subscription payments are billed in INR through Razorpay (supporting
        UPI, RuPay, Visa, Mastercard, and netbanking). View our{" "}
        <Link
          href="/terms"
          className="font-semibold text-[#F3BF4C] underline underline-offset-2"
        >
          Terms &amp; Conditions
        </Link>{" "}
        and{" "}
        <Link
          href="/refund-policy"
          className="font-semibold text-[#F3BF4C] underline underline-offset-2"
        >
          Refund &amp; Cancellation Policy
        </Link>
        .
      </div>
    </div>
  );
}
