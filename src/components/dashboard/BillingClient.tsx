"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CreditCard,
  Loader2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import type { BillingState } from "@/lib/merchant-data";

interface BillingClientProps {
  merchantId: string;
  shopName: string;
  totalStampsUsed: number;
  initialBilling: BillingState;
}

const UNLIMITED_FEATURES = [
  "Apple Wallet and Google Wallet card",
  "Your colors, your logo and a photo on the card",
  "One location included (extra branches ₹299/mo)",
  "A lock screen note on every stamp",
  "Win-back on autopilot, birthday rewards and bring-a-friend",
  "Analytics on visits, returns and which poster brought people in",
  "Unlimited customers and stamps",
  "Counter tablet mode & staff scanner access",
  "Campaigns and offers, with groups, scheduling and quiet hours",
  "Counter poster, table tent and an Instagram story",
];

export function BillingClient({
  merchantId,
  shopName,
  totalStampsUsed,
  initialBilling,
}: BillingClientProps) {
  const [interval, setInterval] = useState<"monthly" | "yearly">(
    initialBilling.interval ?? "monthly"
  );
  const [billing, setBilling] = useState<BillingState>(initialBilling);
  const [hasExplicitChange, setHasExplicitChange] = useState(false);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"upi" | "card">(
    initialBilling.paymentMethod ?? "upi"
  );
  const [upiId, setUpiId] = useState("shop@okicici");
  const [isActivating, setIsActivating] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const storageKey = `nextvisit_billing_${merchantId || "local"}`;

  const cachedBillingRaw = useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return localStorage.getItem(storageKey);
      } catch {
        return null;
      }
    },
    () => null
  );

  const cachedBilling = useMemo(() => {
    if (!cachedBillingRaw) return null;
    try {
      return JSON.parse(cachedBillingRaw) as BillingState;
    } catch {
      return null;
    }
  }, [cachedBillingRaw]);

  const effectiveBilling = hasExplicitChange
    ? billing
    : billing.plan === "unlimited"
    ? billing
    : cachedBilling?.plan === "unlimited"
    ? cachedBilling
    : billing;

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  }

  const remainingFree = Math.max(0, 100 - totalStampsUsed);
  const pct = Math.min(100, Math.round((totalStampsUsed / 100) * 100));
  const isUnlimited = effectiveBilling.plan === "unlimited";

  async function handleActivateTestPro() {
    setIsActivating(true);
    const nextBilling: BillingState = {
      plan: "unlimited",
      interval,
      paymentMethod,
      activatedAt: new Date().toISOString(),
    };

    try {
      localStorage.setItem(storageKey, JSON.stringify(nextBilling));
    } catch {
      // Ignore storage errors
    }

    try {
      await fetch("/api/merchants/metadata", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ billingState: nextBilling }),
      });
      setBilling(nextBilling);
      setHasExplicitChange(true);
      setShowCheckoutModal(false);
      flash("Unlimited plan activated (Test Pro)");
    } finally {
      setIsActivating(false);
    }
  }

  async function handleSwitchToStarter() {
    setIsActivating(true);
    const nextBilling: BillingState = { plan: "starter" };
    try {
      localStorage.setItem(storageKey, JSON.stringify(nextBilling));
    } catch {
      // Ignore storage errors
    }
    try {
      await fetch("/api/merchants/metadata", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ billingState: nextBilling }),
      });
      setBilling(nextBilling);
      setHasExplicitChange(true);
      flash("Switched back to Starter allowance view");
    } finally {
      setIsActivating(false);
    }
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed right-4 top-20 z-50 flex items-center gap-1.5 rounded-full bg-zinc-950 px-4 py-2 text-xs font-semibold text-white shadow-lg">
          <Check className="h-3.5 w-3.5 text-emerald-400" />
          {toast}
        </div>
      )}

      <Link
        href="/dashboard/shop"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-950"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Shop Hub
      </Link>

      {/* Starter Allowance Banner */}
      <div className="rounded-3xl border border-black/10 bg-[#F4F2ED] p-6 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              isUnlimited
                ? "bg-emerald-600 text-white"
                : "bg-emerald-50 text-emerald-700"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {isUnlimited ? "Unlimited Plan · Test Pro Active" : "Starter Plan · Free"}
          </span>

          {isUnlimited && (
            <button
              type="button"
              disabled={isActivating}
              onClick={() => void handleSwitchToStarter()}
              className="text-xs font-semibold text-zinc-500 underline hover:text-zinc-900"
            >
              Reset to Starter
            </button>
          )}
        </div>

        <h1 className="mt-3 text-2xl font-bold tracking-tight text-zinc-950">
          {isUnlimited
            ? `Unlimited stamps active for ${shopName}`
            : `${remainingFree} free stamps left`}
        </h1>
        <p className="mt-1 text-sm text-zinc-600">
          {isUnlimited
            ? `Activated via ${
                effectiveBilling.paymentMethod === "card" ? "Card" : "UPI"
              } (${
                effectiveBilling.interval === "yearly" ? "Yearly" : "Monthly"
              } test checkout).`
            : "You are on Starter: your first 100 stamps are free. Subscribe to Unlimited to keep stamping after that."}
        </p>

        {!isUnlimited && (
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
              <span>{totalStampsUsed} used</span>
              <span>100 free limit</span>
            </div>
            <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-zinc-100">
              <div
                className={`h-full rounded-full transition-all ${
                  remainingFree <= 10 ? "bg-amber-500" : "bg-zinc-950"
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* The Unlimited Plan Card */}
      <div className="rounded-3xl border border-black/15 bg-[#1C1917] p-6 text-[#F4F2ED] shadow-xl sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              NextVisit Unlimited
            </p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-white">
              Everything you need to grow repeat visits
            </h2>
          </div>

          {/* Interactive Monthly / Yearly (Save 25%) Toggle Pill */}
          <div className="inline-flex items-center rounded-full bg-white/10 p-1">
            <button
              type="button"
              onClick={() => setInterval("monthly")}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                interval === "monthly"
                  ? "bg-white text-zinc-950"
                  : "text-zinc-300 hover:text-white"
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setInterval("yearly")}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                interval === "yearly"
                  ? "bg-white text-zinc-950"
                  : "text-zinc-300 hover:text-white"
              }`}
            >
              Yearly
              <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-white">
                Save 25%
              </span>
            </button>
          </div>
        </div>

        {/* Price Callout */}
        <div className="mt-6 flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            {interval === "monthly" ? (
              <>
                <div className="flex items-baseline gap-2.5">
                  <span className="text-lg font-medium text-zinc-400 line-through">
                    ₹499
                  </span>
                  <span className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                    ₹299 a month
                  </span>
                </div>
                <p className="mt-1 text-xs text-zinc-300">
                  40% off for the first 3 months, then ₹499/mo
                </p>
              </>
            ) : (
              <>
                <div className="flex items-baseline gap-2.5">
                  <span className="text-lg font-medium text-zinc-400 line-through">
                    ₹5,988
                  </span>
                  <span className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                    ₹4,499 a year
                  </span>
                </div>
                <p className="mt-1 text-xs text-zinc-300">
                  Save ₹1,489 — 3 months free, paid via UPI or card
                </p>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowCheckoutModal(true)}
            className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 text-sm font-bold text-zinc-950 shadow-sm transition-transform hover:scale-[1.02] active:scale-[0.98]"
          >
            {isUnlimited
              ? "Manage Unlimited Plan"
              : interval === "monthly"
              ? "Subscribe for ₹299/month →"
              : "Subscribe for ₹4,499/year →"}
          </button>
        </div>

        {/* 2-Column Feature Checklist */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {UNLIMITED_FEATURES.map((feature) => (
            <div key={feature} className="flex items-start gap-2.5 text-sm">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span className="text-zinc-200">{feature}</span>
            </div>
          ))}
        </div>
      </div>

      {/* UPI / Card Checkout Confirmation Modal (Razorpay / Dodo Payments ready) */}
      {showCheckoutModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 backdrop-blur-xs sm:items-center">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 text-zinc-950 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Razorpay &amp; Dodo Payments Ready
                </span>
                <h3 className="mt-1.5 text-lg font-bold text-zinc-950">
                  Confirm Unlimited Subscription
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCheckoutModal(false)}
                className="rounded-full p-1 text-zinc-400 hover:bg-zinc-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 rounded-2xl bg-[#F7F6F2] p-4">
              <div className="flex items-center justify-between text-sm font-semibold">
                <span>
                  NextVisit Unlimited (
                  {interval === "monthly" ? "Monthly" : "Yearly"})
                </span>
                <span>{interval === "monthly" ? "₹299/mo" : "₹4,499/yr"}</span>
              </div>
              <p className="mt-1 text-xs text-zinc-500">
                {interval === "monthly"
                  ? "40% off for your first 3 months, then ₹499/month. Cancel anytime."
                  : "Billed yearly via UPI or Card. Save ₹1,489 (3 months free)."}
              </p>
            </div>

            {/* Payment Method Tabs */}
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod("upi")}
                className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-xs font-semibold ${
                  paymentMethod === "upi"
                    ? "border-zinc-950 bg-zinc-950 text-white"
                    : "border-zinc-200 bg-white text-zinc-700"
                }`}
              >
                <Smartphone className="h-4 w-4" />
                UPI / QR
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod("card")}
                className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-xs font-semibold ${
                  paymentMethod === "card"
                    ? "border-zinc-950 bg-zinc-950 text-white"
                    : "border-zinc-200 bg-white text-zinc-700"
                }`}
              >
                <CreditCard className="h-4 w-4" />
                Debit / Credit Card
              </button>
            </div>

            {paymentMethod === "upi" ? (
              <div className="mt-4">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  UPI ID for Autopay
                </label>
                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="yourshop@okaxis"
                  className="mt-1.5 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-950 focus:bg-white"
                />
              </div>
            ) : (
              <div className="mt-4 rounded-2xl border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-600">
                Visa, Mastercard, and RuPay cards supported via Razorpay / Dodo
                Payments test gateway.
              </div>
            )}

            <button
              type="button"
              disabled={isActivating}
              onClick={() => void handleActivateTestPro()}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-zinc-950 py-3.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
            >
              {isActivating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowRight className="h-4 w-4" />
              )}
              Activate Test Pro Status (Free Preview)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
