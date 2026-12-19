"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Script from "next/script";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { BillingState } from "@/lib/merchant-data";

interface RazorpaySuccessResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayFailureResponse {
  error?: {
    description?: string;
    reason?: string;
  };
}

interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    email?: string;
  };
  notes?: Record<string, string>;
  theme?: {
    color?: string;
  };
  modal?: {
    ondismiss?: () => void;
  };
  handler: (response: RazorpaySuccessResponse) => void | Promise<void>;
}

interface RazorpayInstance {
  open: () => void;
  on: (
    event: "payment.failed",
    callback: (response: RazorpayFailureResponse) => void
  ) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => RazorpayInstance;
  }
}

interface BillingClientProps {
  merchantId: string;
  shopName: string;
  userEmail: string;
  ownerName: string;
  totalStampsUsed: number;
  initialBilling: BillingState;
  razorpayKeyId: string;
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
  userEmail,
  ownerName,
  totalStampsUsed,
  initialBilling,
  razorpayKeyId,
}: BillingClientProps) {
  const router = useRouter();
  const [interval, setInterval] = useState<"monthly" | "yearly">(
    initialBilling.interval ?? "monthly"
  );
  const [billing, setBilling] = useState<BillingState>(initialBilling);
  const [hasExplicitChange, setHasExplicitChange] = useState(false);
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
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
    setTimeout(() => setToast(null), 3200);
  }

  const remainingFree = Math.max(0, 100 - totalStampsUsed);
  const pct = Math.min(100, Math.round((totalStampsUsed / 100) * 100));
  const isUnlimited = effectiveBilling.plan === "unlimited";

  async function handleRazorpaySubscribe() {
    setErrorMsg(null);
    setIsProcessingPayment(true);

    try {
      if (typeof window === "undefined" || !window.Razorpay) {
        throw new Error(
          scriptLoaded
            ? "Razorpay Checkout failed to initialize. Please refresh and try again."
            : "Razorpay Checkout is still loading. Please try again in a moment."
        );
      }

      const orderRes = await fetch("/api/razorpay/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan: interval,
          merchantId,
        }),
      });

      const orderData = (await orderRes.json()) as {
        orderId?: string;
        amount?: number;
        currency?: string;
        keyId?: string;
        error?: string;
      };

      if (!orderRes.ok || !orderData.orderId || !orderData.amount) {
        throw new Error(
          orderData.error || "Unable to create Razorpay order right now."
        );
      }

      const activeKey = orderData.keyId || razorpayKeyId;
      if (!activeKey) {
        throw new Error("Razorpay public key is missing.");
      }

      const rzp = new window.Razorpay({
        key: activeKey,
        amount: orderData.amount,
        currency: orderData.currency || "INR",
        name: "NextVisit",
        description:
          interval === "monthly"
            ? "Growth / Unlimited Plan — Monthly"
            : "Growth / Unlimited Plan — Yearly",
        order_id: orderData.orderId,
        prefill: {
          name: ownerName || shopName,
          email: userEmail || undefined,
        },
        notes: {
          merchantId,
          plan: interval,
        },
        theme: {
          color: "#1C1917",
        },
        modal: {
          ondismiss: () => {
            setIsProcessingPayment(false);
          },
        },
        handler: async (response: RazorpaySuccessResponse) => {
          try {
            const verifyRes = await fetch("/api/razorpay/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                plan: interval,
                merchantId,
              }),
            });

            const verifyData = (await verifyRes.json()) as {
              ok?: boolean;
              verified?: boolean;
              billingState?: BillingState;
              error?: string;
            };

            if (!verifyRes.ok || !verifyData.verified || !verifyData.billingState) {
              throw new Error(
                verifyData.error || "Payment signature verification failed."
              );
            }

            try {
              localStorage.setItem(
                storageKey,
                JSON.stringify(verifyData.billingState)
              );
            } catch {
              // Ignore storage errors
            }

            setBilling(verifyData.billingState);
            setHasExplicitChange(true);
            flash("Unlimited Plan Active! Payment verified.");
            router.refresh();
          } catch (err) {
            setErrorMsg(
              err instanceof Error
                ? err.message
                : "Could not verify payment. Please contact support."
            );
          } finally {
            setIsProcessingPayment(false);
          }
        },
      });

      rzp.on("payment.failed", (failure) => {
        setErrorMsg(
          failure.error?.description ||
            "Payment was declined or cancelled. Please try again."
        );
        setIsProcessingPayment(false);
      });

      rzp.open();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not open Razorpay Checkout."
      );
      setIsProcessingPayment(false);
    }
  }

  return (
    <div className="space-y-6">
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="afterInteractive"
        onLoad={() => setScriptLoaded(true)}
      />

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

      {/* Starter / Active Unlimited Banner */}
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
            {isUnlimited ? "Unlimited Plan Active" : "Starter Plan · Free"}
          </span>

          {isUnlimited && effectiveBilling.razorpayPaymentId && (
            <span className="font-mono text-[11px] font-medium text-zinc-500">
              Payment ID: {effectiveBilling.razorpayPaymentId}
            </span>
          )}
        </div>

        <h1 className="mt-3 text-2xl font-bold tracking-tight text-zinc-950">
          {isUnlimited
            ? `Unlimited Plan Active for ${shopName}`
            : `${remainingFree} free stamps left`}
        </h1>
        <p className="mt-1 text-sm text-zinc-600">
          {isUnlimited
            ? `Your Growth / Unlimited plan (${
                effectiveBilling.interval === "yearly" ? "Yearly" : "Monthly"
              }) is active with unlimited stamps, customers, and lock-screen autopilot.`
            : "You are on Starter: your first 100 stamps are free. Subscribe to Unlimited to keep stamping after that."}
        </p>

        {!isUnlimited && (
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
              <span>{totalStampsUsed} used</span>
              <span>100 free limit</span>
            </div>
            <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-zinc-200">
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

      {errorMsg && (
        <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
          {errorMsg}
        </div>
      )}

      {/* The Unlimited Plan Card */}
      <div className="rounded-3xl border border-black/15 bg-[#1C1917] p-6 text-[#F4F2ED] shadow-xl sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              NextVisit Growth · Unlimited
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
                  40% off for the first 3 months, then ₹499/mo · UPI &amp; Cards
                  via Razorpay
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
                  Save ₹1,489 — 3 months free, paid via UPI or card via Razorpay
                </p>
              </>
            )}
          </div>

          <button
            type="button"
            disabled={isProcessingPayment || isUnlimited}
            onClick={() => void handleRazorpaySubscribe()}
            className="inline-flex items-center gap-2 rounded-full bg-[#A3E635] px-6 py-3.5 text-sm font-extrabold text-[#141413] shadow-sm transition-transform hover:scale-[1.02] hover:bg-[#bef264] active:scale-[0.98] disabled:cursor-default disabled:opacity-90"
          >
            {isProcessingPayment ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Opening Razorpay...
              </>
            ) : isUnlimited ? (
              <>
                <CheckCircle2 className="h-4 w-4" />
                Unlimited Plan Active
              </>
            ) : interval === "monthly" ? (
              "Subscribe for ₹299/month →"
            ) : (
              "Subscribe for ₹4,499/year →"
            )}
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

        <div className="mt-6 flex items-center gap-2 border-t border-white/10 pt-4 text-xs text-zinc-400">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          <span>
            Secured by Razorpay Standard Checkout · Supports UPI, Visa,
            Mastercard, RuPay &amp; Netbanking.
          </span>
        </div>
      </div>
    </div>
  );
}
