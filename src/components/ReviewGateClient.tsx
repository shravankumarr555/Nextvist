"use client";

import { useState, type FormEvent } from "react";
import {
  CheckCircle2,
  Copy,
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
  locationId?: string | null;
  passId?: string | null;
}

const QUICK_FILL_CHIPS = [
  "Great service!",
  "Friendly staff",
  "Very clean & professional",
  "Highly recommend",
] as const;

export function ReviewGateClient({
  merchant,
  program,
  googleReviewUrl,
  locationId = null,
  passId = null,
}: ReviewGateClientProps) {
  const [selectedRating, setSelectedRating] = useState<number>(0);
  const [hoveredRating, setHoveredRating] = useState<number>(0);
  const [comment, setComment] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedPrivate, setSubmittedPrivate] = useState(false);
  const [submittedPublic, setSubmittedPublic] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const brandBg = normalizeHex(merchant.brand_color, "#18181B");
  const brandFg = getContrastTextColor(brandBg);

  const activeRating = hoveredRating || selectedRating;
  const trimmedReviewUrl = googleReviewUrl.trim();

  function showToast(msg: string) {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  }

  function handleSelectStar(star: number) {
    setSelectedRating(star);
    setErrorMsg(null);
    setSubmittedPrivate(false);
    setSubmittedPublic(false);
  }

  function handleChipTap(chip: string) {
    setComment((prev) => {
      const clean = prev.trim();
      if (!clean) return chip;
      if (clean.toLowerCase().includes(chip.toLowerCase())) return prev;
      return `${clean} ${chip}`;
    });
  }

  function copyTextSafely(text: string) {
    if (!text) return;
    try {
      if (navigator?.clipboard?.writeText) {
        void navigator.clipboard.writeText(text).catch(() => {});
        return;
      }
    } catch {
      // Fall back to execCommand below
    }

    try {
      const el = document.createElement("textarea");
      el.value = text;
      el.setAttribute("readonly", "");
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    } catch {
      // Silent fallback if clipboard is blocked
    }
  }

  async function saveReviewToApi(rating: number, text: string) {
    const res = await fetch("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({
        programId: program.id,
        pass_id: passId,
        location_id: locationId,
        rating,
        comment: text,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      throw new Error(data.error || "Could not save your review.");
    }
  }

  async function handleCopyAndPostPublic() {
    if (selectedRating <= 2) return;
    setErrorMsg(null);
    setIsSubmitting(true);

    const trimmedComment = comment.trim();

    // 1. Copy comment synchronously & open Google Review URL immediately on user gesture
    if (trimmedComment) {
      copyTextSafely(trimmedComment);
    }

    if (trimmedReviewUrl) {
      window.open(trimmedReviewUrl, "_blank", "noopener,noreferrer");
      showToast(
        trimmedComment
          ? "Copied! Just tap Paste & Post on Google Maps."
          : "Opening Google Maps — thanks for your review!"
      );
    } else {
      showToast("Thanks for your feedback!");
    }

    // 2. Persist { pass_id, location_id, rating, comment } to Supabase customer_reviews
    try {
      await saveReviewToApi(selectedRating, trimmedComment);
      setSubmittedPublic(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not save your review."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSubmitPrivate(e: FormEvent) {
    e.preventDefault();
    const trimmedComment = comment.trim();
    if (!trimmedComment) {
      setErrorMsg("Please share how we can improve your next visit.");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      await saveReviewToApi(selectedRating, trimmedComment);
      setSubmittedPrivate(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to send feedback."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#111827]">
      {toastMsg && (
        <div
          role="status"
          className="fixed inset-x-4 top-4 z-50 mx-auto max-w-md rounded-2xl border border-[#0F766E]/20 bg-[#FFFFFF] px-4 py-3 text-center text-xs font-semibold text-[#111827] shadow-xl"
        >
          {toastMsg}
        </div>
      )}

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
        <div className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-6 shadow-xl shadow-black/5 sm:p-8">
          <div className="text-center">
            <h2 className="text-lg font-bold text-[#111827]">
              Tap a star to rate your visit
            </h2>
            <p className="mt-1 text-xs text-[#4B5563]">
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
                          : "fill-[#F8F9FA] text-[#E5E7EB]"
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {errorMsg && (
            <div className="mt-5 rounded-2xl border border-[#DC2626]/25 bg-red-50 px-3.5 py-2.5 text-xs text-[#DC2626]">
              {errorMsg}
            </div>
          )}

          {/* 3, 4, or 5 Stars -> Quick Chips + Copy & Post on Google Maps */}
          {selectedRating > 2 && (
            <div className="mt-6 space-y-4 border-t border-[#E5E7EB] pt-5">
              <div>
                <h3 className="text-sm font-bold text-[#111827]">
                  Thanks for the {selectedRating}-star rating!
                </h3>
                <p className="mt-0.5 text-xs text-[#4B5563]">
                  {trimmedReviewUrl
                    ? "Tap a quick tag or write a few words—we'll copy it so you can paste & post in one tap."
                    : "Tap a quick tag or share a short note about your visit."}
                </p>
              </div>

              {/* 1-Tap Quick-Fill Chips */}
              <div className="flex flex-wrap gap-2">
                {QUICK_FILL_CHIPS.map((chip) => {
                  const selected = comment
                    .toLowerCase()
                    .includes(chip.toLowerCase());
                  return (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => handleChipTap(chip)}
                      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        selected
                          ? "border-[#0F766E] bg-[#0F766E] text-white"
                          : "border-[#E5E7EB] bg-[#F8F9FA] text-[#111827] hover:border-[#0F766E]/40 hover:bg-[#F0FDFA]"
                      }`}
                    >
                      {chip}
                    </button>
                  );
                })}
              </div>

              <textarea
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Write a quick comment (optional)..."
                className="w-full resize-none rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-3.5 text-sm text-[#111827] outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15"
              />

              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void handleCopyAndPostPublic()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0F766E] px-5 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#115E59] disabled:opacity-60"
              >
                {isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : trimmedReviewUrl ? (
                  <Copy className="h-4 w-4" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {trimmedReviewUrl
                  ? "Copy & Post on Google Maps"
                  : "Send Feedback"}
              </button>

              {submittedPublic && (
                <div className="flex items-center justify-center gap-1.5 rounded-2xl border border-[#059669]/25 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-[#059669]">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#059669]" />
                  <span>
                    {trimmedReviewUrl
                      ? "Copied! Just tap Paste & Post on Google Maps."
                      : "Thanks for your feedback!"}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* 1 or 2 Stars -> Private Feedback Form */}
          {selectedRating >= 1 && selectedRating <= 2 && (
            <div className="mt-6">
              {submittedPrivate ? (
                <div className="rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] p-5 text-center">
                  <CheckCircle2 className="mx-auto h-7 w-7 text-[#059669]" />
                  <h3 className="mt-2 text-base font-bold text-[#111827]">
                    Thank you for your feedback
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#4B5563]">
                    Your note has been sent privately to {merchant.shop_name} so
                    we can improve your next visit.
                  </p>
                </div>
              ) : (
                <form
                  onSubmit={(e) => void handleSubmitPrivate(e)}
                  className="space-y-3.5 border-t border-[#E5E7EB] pt-5"
                >
                  <div>
                    <h3 className="text-sm font-bold text-[#111827]">
                      How can we improve your next visit?
                    </h3>
                    <p className="mt-0.5 text-xs text-[#4B5563]">
                      Send a private note directly to the shop owner.
                    </p>
                  </div>

                  <textarea
                    rows={3}
                    required
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="How can we improve your next visit?"
                    className="w-full resize-none rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-3.5 text-sm text-[#111827] outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15"
                  />

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Your name (optional)"
                      className="rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] px-3.5 py-2.5 text-xs text-[#111827] outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15"
                    />
                    <input
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="Phone (optional)"
                      className="rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] px-3.5 py-2.5 text-xs text-[#111827] outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0F766E] px-5 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#115E59] disabled:opacity-60"
                  >
                    {isSubmitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    Send Private Feedback
                  </button>
                </form>
              )}

              {trimmedReviewUrl && (
                <div className="mt-4 text-center">
                  <a
                    href={trimmedReviewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#4B5563] underline underline-offset-2 hover:text-[#0F766E]"
                  >
                    Or leave a review on Google
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}
            </div>
          )}
        </div>

        <p className="mt-8 text-center text-xs text-[#4B5563]">
          Powered by <span className="font-semibold text-[#111827]">NextVisit</span>
        </p>
      </div>
    </div>
  );
}
