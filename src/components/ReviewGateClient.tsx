"use client";

import { useState, type FormEvent } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  Send,
  Star,
} from "lucide-react";
import type { LoyaltyProgram, Merchant } from "@/types/loyalty";
import { getContrastTextColor, normalizeHex } from "@/lib/colors";

interface ReviewGateClientProps {
  merchant: Merchant;
  program: LoyaltyProgram;
  googleReviewUrl: string;
}

export function ReviewGateClient({
  merchant,
  program,
  googleReviewUrl,
}: ReviewGateClientProps) {
  const [selectedRating, setSelectedRating] = useState<number>(0);
  const [hoveredRating, setHoveredRating] = useState<number>(0);
  const [feedback, setFeedback] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedPrivate, setSubmittedPrivate] = useState(false);
  const [redirectingGoogle, setRedirectingGoogle] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const brandBg = normalizeHex(merchant.brand_color, "#18181B");
  const brandFg = getContrastTextColor(brandBg);

  const activeRating = hoveredRating || selectedRating;

  function handleSelectStar(star: number) {
    setSelectedRating(star);
    setErrorMsg(null);
    setSubmittedPrivate(false);

    if (star >= 4 && googleReviewUrl.trim()) {
      setRedirectingGoogle(true);
      setTimeout(() => {
        window.location.href = googleReviewUrl.trim();
      }, 650);
    } else {
      setRedirectingGoogle(false);
    }
  }

  async function handleSubmitPrivate(e: FormEvent) {
    e.preventDefault();
    if (!feedback.trim()) {
      setErrorMsg("Please share what we could have done better.");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          programId: program.id,
          rating: selectedRating,
          feedback: feedback.trim(),
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Could not submit feedback.");
      }
      setSubmittedPrivate(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to send note.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-zinc-950">
      {/* Brand Header */}
      <div
        className="px-4 pb-16 pt-10 text-center"
        style={{ backgroundColor: brandBg, color: brandFg }}
      >
        <div className="mx-auto flex max-w-md flex-col items-center">
          {merchant.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={merchant.logo_url}
              alt={merchant.shop_name}
              className="h-16 w-16 rounded-2xl bg-white object-cover shadow-md ring-2 ring-white/30"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 text-lg font-bold tracking-wider ring-1 ring-white/25">
              {merchant.shop_name.slice(0, 2).toUpperCase()}
            </div>
          )}

          <h1 className="mt-4 text-2xl font-bold tracking-tight">
            {merchant.shop_name}
          </h1>
          <p className="mt-1 text-sm opacity-85">
            How was your visit with us today?
          </p>
        </div>
      </div>

      {/* Main Rating Card */}
      <div className="mx-auto -mt-10 max-w-md px-4 pb-16">
        <div className="rounded-3xl border border-zinc-200/90 bg-white p-6 shadow-xl shadow-black/5 sm:p-8">
          <div className="text-center">
            <h2 className="text-lg font-bold text-zinc-950">
              Tap a star to rate your visit
            </h2>
            <p className="mt-1 text-xs text-zinc-500">
              Takes less than 15 seconds.
            </p>

            {/* 1-to-5 Star Selector */}
            <div className="mt-6 flex items-center justify-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => {
                const filled = star <= activeRating;
                return (
                  <button
                    key={star}
                    type="button"
                    aria-label={`Rate ${star} out of 5 stars`}
                    onMouseEnter={() => setHoveredRating(star)}
                    onMouseLeave={() => setHoveredRating(0)}
                    onClick={() => handleSelectStar(star)}
                    className="rounded-2xl p-2 transition-transform hover:scale-110 active:scale-95"
                  >
                    <Star
                      className={`h-10 w-10 transition-colors ${
                        filled
                          ? "fill-amber-400 text-amber-400"
                          : "fill-zinc-100 text-zinc-300"
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4 or 5 Stars -> Redirect to Google Reviews */}
          {selectedRating >= 4 && (
            <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
              <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-600" />
              <h3 className="mt-2 text-base font-bold text-emerald-950">
                Thank you for the {selectedRating}-star rating!
              </h3>
              {googleReviewUrl.trim() ? (
                <>
                  <p className="mt-1 text-xs text-emerald-800">
                    {redirectingGoogle
                      ? "Taking you to Google Reviews now…"
                      : "Share your kind words on Google to help our local shop grow."}
                  </p>
                  <a
                    href={googleReviewUrl.trim()}
                    className="mt-4 inline-flex items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-800"
                  >
                    Continue to Google Reviews
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </>
              ) : (
                <p className="mt-1 text-xs text-emerald-800">
                  We appreciate your support! See you on your next visit at{" "}
                  {merchant.shop_name}.
                </p>
              )}
            </div>
          )}

          {/* 1 to 3 Stars -> Private Feedback Form */}
          {selectedRating >= 1 && selectedRating <= 3 && (
            <div className="mt-6">
              {submittedPrivate ? (
                <div className="rounded-2xl border border-zinc-200 bg-[#F7F6F2] p-5 text-center">
                  <CheckCircle2 className="mx-auto h-7 w-7 text-zinc-900" />
                  <h3 className="mt-2 text-base font-bold text-zinc-950">
                    Sent privately to {merchant.shop_name}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-600">
                    Thank you for letting the owner know directly so they can
                    make your next visit better.
                  </p>
                </div>
              ) : (
                <form
                  onSubmit={(e) => void handleSubmitPrivate(e)}
                  className="space-y-3.5 border-t border-zinc-100 pt-5"
                >
                  <div>
                    <h3 className="text-sm font-bold text-zinc-950">
                      Sorry we didn&apos;t hit 5 stars
                    </h3>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      Send a private note straight to the shop owner so we can
                      fix it right away.
                    </p>
                  </div>

                  {errorMsg && (
                    <div className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                      {errorMsg}
                    </div>
                  )}

                  <textarea
                    rows={3}
                    required
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    placeholder="Tell us what happened during your visit..."
                    className="w-full resize-none rounded-2xl border border-zinc-200 bg-[#F7F6F2] p-3.5 text-sm text-zinc-950 outline-none focus:border-zinc-950 focus:bg-white"
                  />

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Your name (optional)"
                      className="rounded-2xl border border-zinc-200 bg-[#F7F6F2] px-3.5 py-2.5 text-xs text-zinc-950 outline-none focus:border-zinc-950 focus:bg-white"
                    />
                    <input
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="Phone (optional)"
                      className="rounded-2xl border border-zinc-200 bg-[#F7F6F2] px-3.5 py-2.5 text-xs text-zinc-950 outline-none focus:border-zinc-950 focus:bg-white"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
                  >
                    {isSubmitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    Send private feedback to owner
                  </button>
                </form>
              )}
            </div>
          )}
        </div>

        <p className="mt-8 text-center text-xs text-zinc-400">
          Powered by <span className="font-semibold text-zinc-600">NextVisit</span>
        </p>
      </div>
    </div>
  );
}
