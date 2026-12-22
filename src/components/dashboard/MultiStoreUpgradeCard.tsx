"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Script from "next/script";
import {
  Building2,
  Check,
  KeyRound,
  Loader2,
  MapPin,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
} from "lucide-react";

interface RazorpaySuccessResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface MultiStoreUpgradeCardProps {
  merchantId: string;
  shopName: string;
  userEmail: string;
  ownerName: string;
  razorpayKeyId: string;
  isAlreadyEnabled?: boolean;
  currentMaxLocations?: number;
  currentCount?: number;
  compact?: boolean;
  onSuccessRedirect?: string;
}

const FEATURES = [
  {
    icon: MapPin,
    title: "Unique Store ID per branch",
    desc: "Auto-generated IDs (NV-1001, NV-1002) to separate branch traffic.",
  },
  {
    icon: Star,
    title: "Branch-specific Google Reviews",
    desc: "Each branch links to its own Google Business Profile review box.",
  },
  {
    icon: KeyRound,
    title: "Branch Counter Tablet PINs",
    desc: "Launch dedicated /kiosk/[storeCode] URLs with per-branch 4-digit PINs.",
  },
  {
    icon: Users,
    title: "Manager & Staff logins",
    desc: "Invite team members with branch-scoped stamping & override roles.",
  },
];

export function MultiStoreUpgradeCard({
  merchantId,
  shopName,
  userEmail,
  ownerName,
  razorpayKeyId,
  isAlreadyEnabled = false,
  currentMaxLocations = 1,
  currentCount = 1,
  compact = false,
  onSuccessRedirect,
}: MultiStoreUpgradeCardProps) {
  const router = useRouter();
  const [interval, setInterval] = useState<"monthly" | "yearly">("monthly");
  const [packageType, setPackageType] = useState<"extra" | "bundle5">("extra");
  const [quantity, setQuantity] = useState(1);
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const planCode =
    packageType === "bundle5"
      ? interval === "yearly"
        ? "store_bundle_5_yearly"
        : "store_bundle_5_monthly"
      : interval === "yearly"
      ? "extra_store_yearly"
      : "extra_store_monthly";

  const priceLabel =
    packageType === "bundle5"
      ? interval === "yearly"
        ? "₹9,999/year"
        : "₹999/month"
      : interval === "yearly"
      ? `₹${(1999 * quantity).toLocaleString("en-IN")}/year`
      : `₹${(199 * quantity).toLocaleString("en-IN")}/month`;

  async function handleCheckout() {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsProcessing(true);

    try {
      if (typeof window === "undefined" || !window.Razorpay) {
        throw new Error(
          scriptLoaded
            ? "Razorpay Checkout failed to initialize. Please refresh and try again."
            : "Razorpay Checkout is still loading. Try again in a moment."
        );
      }

      const orderRes = await fetch("/api/razorpay/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan: planCode,
          merchantId,
          quantity: packageType === "extra" ? quantity : 1,
        }),
      });

      const orderData = (await orderRes.json()) as {
        error?: string;
        orderId?: string;
        amount?: number;
        currency?: string;
        keyId?: string;
      };

      if (!orderRes.ok || !orderData.orderId || !orderData.amount) {
        throw new Error(orderData.error || "Could not create Razorpay order.");
      }

      const checkoutKey = orderData.keyId || razorpayKeyId;
      if (!checkoutKey) {
        throw new Error("Missing Razorpay Key ID.");
      }

      const rzp = new window.Razorpay({
        key: checkoutKey,
        amount: orderData.amount,
        currency: orderData.currency || "INR",
        name: "NextVisit",
        description:
          packageType === "bundle5"
            ? `5-Store Multi-Branch Bundle (${interval})`
            : `${quantity} Extra Store Slot${quantity > 1 ? "s" : ""} (${interval})`,
        order_id: orderData.orderId,
        prefill: {
          name: ownerName || shopName,
          email: userEmail || undefined,
        },
        notes: {
          merchantId,
          plan: planCode,
        },
        theme: { color: "#1C1917" },
        modal: {
          ondismiss: () => setIsProcessing(false),
        },
        handler: async (response: RazorpaySuccessResponse) => {
          try {
            const verifyRes = await fetch("/api/razorpay/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                ...response,
                plan: planCode,
                quantity: packageType === "extra" ? quantity : 1,
                merchantId,
              }),
            });
            const verifyData = (await verifyRes.json()) as {
              error?: string;
              verified?: boolean;
            };
            if (!verifyRes.ok || !verifyData.verified) {
              throw new Error(
                verifyData.error || "Payment signature verification failed."
              );
            }

            setSuccessMsg("Extra store slot unlocked! Loading Multi-Store tools...");
            if (onSuccessRedirect) {
              router.push(onSuccessRedirect);
            }
            router.refresh();
          } catch (err) {
            setErrorMsg(
              err instanceof Error ? err.message : "Payment verification failed."
            );
          } finally {
            setIsProcessing(false);
          }
        },
      });

      rzp.on("payment.failed", (resp) => {
        setErrorMsg(resp.error?.description || "Payment did not complete.");
        setIsProcessing(false);
      });

      rzp.open();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not launch payment."
      );
      setIsProcessing(false);
    }
  }

  return (
    <div
      className={`rounded-3xl border border-black/10 bg-[#F4F2ED] shadow-2xs ${
        compact ? "p-5" : "p-6 sm:p-8"
      }`}
    >
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="afterInteractive"
        onLoad={() => setScriptLoaded(true)}
      />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1C1917] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#A3E635]">
            <Building2 className="h-3.5 w-3.5" />
            {isAlreadyEnabled
              ? `Add Store Slots (${currentCount}/${currentMaxLocations} used)`
              : "Multi-Store & Team Access"}
          </span>
          <h2 className="mt-2.5 text-xl font-extrabold tracking-tight text-zinc-950 sm:text-2xl">
            {isAlreadyEnabled
              ? "Add another store branch"
              : "Run multiple branches with one shared loyalty card"}
          </h2>
          <p className="mt-1 text-sm text-zinc-600">
            {isAlreadyEnabled
              ? "Unlock another branch slot to get a new Store ID, branch Google Review link, and dedicated Counter Tablet Kiosk."
              : "Single-store accounts stay ultra-simple. Upgrade only when you open another branch or add manager/staff logins."}
          </p>
        </div>

        {/* Monthly / Yearly Toggle */}
        <div className="inline-flex rounded-full border border-black/10 bg-[#E6E3DD] p-1">
          <button
            type="button"
            onClick={() => setInterval("monthly")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
              interval === "monthly"
                ? "bg-[#1C1917] text-white"
                : "text-zinc-700 hover:text-zinc-950"
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setInterval("yearly")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
              interval === "yearly"
                ? "bg-[#1C1917] text-white"
                : "text-zinc-700 hover:text-zinc-950"
            }`}
          >
            Yearly (2 mos free)
          </button>
        </div>
      </div>

      {!compact && (
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="flex items-start gap-3 rounded-2xl border border-black/10 bg-white p-4"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFECE6] text-zinc-900">
                  <Icon className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-bold text-zinc-950">{feat.title}</p>
                  <p className="mt-0.5 text-xs text-zinc-500">{feat.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Package Options */}
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setPackageType("extra")}
          className={`rounded-2xl border p-4 text-left transition-all ${
            packageType === "extra"
              ? "border-[#1C1917] bg-[#1C1917] text-white shadow-sm"
              : "border-black/10 bg-white text-zinc-950 hover:border-black/25"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider opacity-80">
              Per Additional Store
            </span>
            {packageType === "extra" && (
              <Check className="h-4 w-4 text-[#A3E635]" />
            )}
          </div>
          <p className="mt-1.5 text-xl font-extrabold">
            {interval === "yearly" ? "+₹1,999 / yr" : "+₹199 / mo"}
          </p>
          <p
            className={`mt-1 text-xs ${
              packageType === "extra" ? "text-stone-300" : "text-zinc-500"
            }`}
          >
            Includes 1 extra branch slot + unlimited team logins
          </p>
        </button>

        <button
          type="button"
          onClick={() => setPackageType("bundle5")}
          className={`rounded-2xl border p-4 text-left transition-all ${
            packageType === "bundle5"
              ? "border-[#1C1917] bg-[#1C1917] text-white shadow-sm"
              : "border-black/10 bg-white text-zinc-950 hover:border-black/25"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider opacity-80">
              <Sparkles className="h-3.5 w-3.5 text-[#A3E635]" />
              Up to 5 Stores Bundle
            </span>
            {packageType === "bundle5" && (
              <Check className="h-4 w-4 text-[#A3E635]" />
            )}
          </div>
          <p className="mt-1.5 text-xl font-extrabold">
            {interval === "yearly" ? "₹9,999 / yr" : "₹999 / mo"}
          </p>
          <p
            className={`mt-1 text-xs ${
              packageType === "bundle5" ? "text-stone-300" : "text-zinc-500"
            }`}
          >
            Best for growing multi-branch brands (5 total branches)
          </p>
        </button>
      </div>

      {packageType === "extra" && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/10 bg-white px-4 py-3">
          <span className="text-xs font-bold text-zinc-700">
            How many extra store slots?
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-zinc-200 bg-[#F7F6F2] text-sm font-bold"
            >
              -
            </button>
            <span className="w-8 text-center font-mono text-sm font-extrabold">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(20, q + 1))}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-zinc-200 bg-[#F7F6F2] text-sm font-bold"
            >
              +
            </button>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          {successMsg}
        </div>
      )}

      <div className="mt-5 flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
        <p className="flex items-center gap-1.5 text-xs text-zinc-500">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          Secured by Razorpay · UPI, Cards &amp; NetBanking
        </p>

        <button
          type="button"
          disabled={isProcessing}
          onClick={() => void handleCheckout()}
          className="inline-flex items-center justify-center gap-2 rounded-full border border-black/15 bg-[#A3E635] px-6 py-3.5 text-sm font-extrabold text-[#141413] shadow-sm transition-all hover:bg-[#bef264] disabled:opacity-60"
        >
          {isProcessing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Opening Checkout...
            </>
          ) : packageType === "bundle5" ? (
            `Buy 5-Store Bundle (${priceLabel})`
          ) : (
            `Buy Extra Store Slot (${priceLabel})`
          )}
        </button>
      </div>
    </div>
  );
}
