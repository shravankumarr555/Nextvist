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
      <div className="flex flex-col items-start justify-between gap-4 rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-5 shadow-xs sm:flex-row sm:items-center sm:px-7">
        <div>
          <p className="text-sm font-extrabold text-[#111827]">
            Choose your billing cycle
          </p>
          <p className="text-xs text-[#4B5563]">
            All prices are in Indian Rupees (INR). UPI, debit cards, and credit
            cards accepted via Razorpay.
          </p>
        </div>

        <div
          role="group"
          aria-label="Billing cycle"
          className="inline-flex items-center rounded-full border border-[#E5E7EB] bg-[#F8F9FA] p-1"
        >
          <button
            type="button"
            onClick={() => setBillingCycle("monthly")}
            className={`rounded-full px-4 py-2 text-xs font-extrabold transition-all ${
              !isYearly
                ? "bg-[#0F766E] text-white shadow-xs"
                : "text-[#4B5563] hover:text-[#111827]"
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setBillingCycle("yearly")}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold transition-all ${
              isYearly
                ? "bg-[#0F766E] text-white shadow-xs"
                : "text-[#4B5563] hover:text-[#111827]"
            }`}
          >
            <span>Yearly</span>
            <span className="rounded-full bg-[#F0FDFA] px-2 py-0.5 text-[10px] font-extrabold text-[#0F766E]">
              Save 25%
            </span>
          </button>
        </div>
      </div>

      {/* Main Plan Cards */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Starter Plan */}
        <div className="flex flex-col justify-between rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-7 shadow-sm sm:p-8">
          <div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#4B5563]">
                Starter Plan
              </span>
              <span className="rounded-full border border-[#0F766E]/20 bg-[#F0FDFA] px-3 py-1 text-[11px] font-bold text-[#0F766E]">
                Free to start
              </span>
            </div>

            <div className="mt-5 flex items-baseline gap-2">
              <span className="text-4xl font-extrabold tracking-tight text-[#111827] sm:text-5xl">
                ₹0
              </span>
              <span className="text-sm font-medium text-[#4B5563]">
                / first 100 stamps
              </span>
            </div>
            <p className="mt-2 text-sm text-[#4B5563]">
              First 100 stamps free, 1 location, no card required. Ideal for
              testing NextVisit at your counter.
            </p>

            <ul className="mt-6 space-y-3 border-t border-[#E5E7EB] pt-6">
              {STARTER_FEATURES.map((feature) => (
                <li
                  key={feature}
                  className="flex items-start gap-2.5 text-sm text-[#111827]"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F0FDFA] text-[#0F766E]">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </div>

          <Link
            href="/start"
            className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#E5E7EB] bg-[#F8F9FA] px-6 py-3.5 text-sm font-extrabold text-[#111827] transition-colors hover:bg-[#F0FDFA] hover:text-[#0F766E]"
          >
            Start Free with 100 Stamps
            <ArrowRight className="h-4 w-4 text-[#0F766E]" />
          </Link>
        </div>

        {/* Growth Plan */}
        <div className="relative flex flex-col justify-between overflow-hidden rounded-3xl border-2 border-[#0F766E] bg-[#FFFFFF] p-7 text-[#111827] shadow-lg sm:p-8">
          <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[#0F766E]/8 blur-3xl" />

          <div className="relative">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[#0F766E]">
                <Sparkles className="h-3.5 w-3.5" />
                {isYearly ? "Growth Plan (Yearly)" : "Growth Plan (Monthly)"}
              </span>
              <span className="rounded-full bg-[#0F766E] px-3 py-1 text-[11px] font-extrabold text-white">
                {isYearly ? "Save 25%" : "Intro Offer"}
              </span>
            </div>

            {isYearly ? (
              <div className="mt-5">
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-extrabold tracking-tight text-[#111827] sm:text-5xl">
                    ₹4,499
                  </span>
                  <span className="text-sm font-medium text-[#4B5563]">
                    / year
                  </span>
                </div>
                <p className="mt-2 text-sm text-[#4B5563]">
                  Save 25% — billed annually, UPI &amp; cards accepted. Prefer
                  monthly?{" "}
                  <button
                    type="button"
                    onClick={() => setBillingCycle("monthly")}
                    className="font-semibold text-[#0F766E] underline underline-offset-4 hover:text-[#115E59]"
                  >
                    ₹299/month intro, then ₹499/month
                  </button>
                  .
                </p>
              </div>
            ) : (
              <div className="mt-5">
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span className="text-4xl font-extrabold tracking-tight text-[#111827] sm:text-5xl">
                    ₹299
                  </span>
                  <span className="text-sm font-medium text-[#4B5563]">
                    / month
                  </span>
                  <span className="rounded-full border border-[#0F766E]/20 bg-[#F0FDFA] px-2.5 py-0.5 text-xs font-semibold text-[#0F766E]">
                    Introductory offer for first 3 months
                  </span>
                </div>
                <p className="mt-2 text-sm text-[#4B5563]">
                  Then <strong className="text-[#111827]">₹499/month</strong>{" "}
                  standard rate. Or switch to{" "}
                  <button
                    type="button"
                    onClick={() => setBillingCycle("yearly")}
                    className="font-semibold text-[#0F766E] underline underline-offset-4 hover:text-[#115E59]"
                  >
                    ₹4,499/year (save 25%)
                  </button>
                  .
                </p>
              </div>
            )}

            <ul className="mt-6 space-y-3 border-t border-[#E5E7EB] pt-6">
              {GROWTH_FEATURES.map((feature) => (
                <li
                  key={feature}
                  className="flex items-start gap-2.5 text-sm text-[#111827]"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0F766E] text-white">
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
            <p className="flex items-center justify-center gap-1.5 text-center text-xs text-[#4B5563]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#0F766E]" />
              Cancel anytime · 7-day refund window for eligible first-time plans
            </p>
          </div>
        </div>
      </div>

      {/* Extra Branch Add-on */}
      <div className="flex flex-col justify-between gap-5 rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-6 shadow-xs sm:flex-row sm:items-center sm:p-8">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F0FDFA] text-[#0F766E]">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0F766E]">
              Multi-Location Add-on
            </p>
            <h2 className="mt-1 text-xl font-extrabold text-[#111827]">
              Extra Branch Add-on — ₹299/month per additional location
            </h2>
            <p className="mt-1 text-sm text-[#4B5563]">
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
      <div className="rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] px-5 py-4 text-xs leading-relaxed text-[#4B5563]">
        All subscription payments are billed in INR through Razorpay (supporting
        UPI, RuPay, Visa, Mastercard, and netbanking). View our{" "}
        <Link
          href="/terms"
          className="font-semibold text-[#0F766E] underline underline-offset-2 hover:text-[#115E59]"
        >
          Terms &amp; Conditions
        </Link>{" "}
        and{" "}
        <Link
          href="/refund-policy"
          className="font-semibold text-[#0F766E] underline underline-offset-2 hover:text-[#115E59]"
        >
          Refund &amp; Cancellation Policy
        </Link>
        .
      </div>
    </div>
  );
}
