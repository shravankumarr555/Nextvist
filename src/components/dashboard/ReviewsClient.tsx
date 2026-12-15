"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Inbox,
  Loader2,
  MessageSquareHeart,
  QrCode,
  Star,
} from "lucide-react";
import type { PrivateReviewFeedback, ReviewSettings } from "@/lib/merchant-data";
import type { LoyaltyProgram, Merchant } from "@/types/loyalty";

interface ReviewsClientProps {
  merchant: Merchant;
  program: LoyaltyProgram;
  initialSettings: ReviewSettings;
  initialPrivateReviews: PrivateReviewFeedback[];
  lanOrigin: string | null;
}

export function ReviewsClient({
  program,
  initialSettings,
  initialPrivateReviews,
  lanOrigin,
}: ReviewsClientProps) {
  const [settings, setSettings] = useState<ReviewSettings>(initialSettings);
  const [reviews, setReviews] = useState<PrivateReviewFeedback[]>(
    initialPrivateReviews
  );
  const [isSaving, setIsSaving] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const storageKey = `nextvisit_reviews_${program.id}`;

  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => ""
  );
  const isLocal = origin.includes("localhost") || origin.includes("127.0.0.1");
  const baseUrl = (isLocal && lanOrigin ? lanOrigin : origin).replace(
    /\/+$/,
    ""
  );
  const reviewUrl = `${baseUrl}/review/${program.id}`;

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  }

  async function persistSettings(next: ReviewSettings) {
    setSettings(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/merchants/metadata", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewSettings: next }),
      });
      if (res.ok) {
        flash("Review settings saved");
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSaveForm(e: FormEvent) {
    e.preventDefault();
    await persistSettings(settings);
  }

  async function handleToggleResolved(id: string) {
    setReviews((prev) =>
      prev.map((r) => (r.id === id ? { ...r, resolved: !r.resolved } : r))
    );
    await fetch("/api/merchants/metadata", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resolveReviewId: id }),
    });
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(reviewUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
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

      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-amber-700">
          <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
          Smart Google Reviews Gate
        </span>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-zinc-950">
          Reviews
        </h1>
        <p className="mt-1 text-sm text-zinc-600">
          4 &amp; 5 stars go straight to Google Reviews. 1–3 stars come privately
          to your inbox first.
        </p>
      </div>

      {/* Merchant Settings Form */}
      <form
        onSubmit={(e) => void handleSaveForm(e)}
        className="space-y-5 rounded-3xl border border-black/10 bg-[#F4F2ED] p-5 shadow-2xs sm:p-6"
      >
        <div>
          <label
            htmlFor="google-review-url"
            className="block text-xs font-semibold uppercase tracking-wider text-zinc-600"
          >
            Google Business Review Link
          </label>
          <input
            id="google-review-url"
            type="url"
            value={settings.googleReviewUrl}
            onChange={(e) =>
              setSettings((s) => ({ ...s, googleReviewUrl: e.target.value }))
            }
            placeholder="https://g.page/r/your-shop-id/review"
            className="mt-1.5 w-full rounded-2xl border border-zinc-200 bg-[#F7F6F2] px-4 py-3 text-sm text-zinc-950 outline-none focus:border-zinc-950 focus:bg-white"
          />
          <p className="mt-1.5 text-xs text-zinc-500">
            Find this in Google Business Profile → Ask for reviews.
          </p>
        </div>

        {/* Ask after visit # toggle + count */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-200/80 bg-[#F7F6F2] p-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Toggle review prompt"
              onClick={() =>
                void persistSettings({
                  ...settings,
                  askAfterEnabled: !settings.askAfterEnabled,
                })
              }
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                settings.askAfterEnabled ? "bg-emerald-600" : "bg-zinc-300"
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                  settings.askAfterEnabled ? "left-5.5" : "left-0.5"
                }`}
              />
            </button>
            <div>
              <p className="text-sm font-bold text-zinc-950">Ask after visit #</p>
              <p className="text-xs text-zinc-500">
                Lock-screen prompt triggers automatically once a customer hits
                this visit count.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-zinc-500">Visit #</span>
            <input
              type="number"
              min={1}
              max={10}
              value={settings.askAfterVisit}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  askAfterVisit: Math.max(
                    1,
                    Math.min(10, Number(e.target.value) || 2)
                  ),
                }))
              }
              className="w-16 rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5 text-center text-sm font-bold text-zinc-950 outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 rounded-full bg-zinc-950 px-5 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
          >
            {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Save review settings
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? "Copied link" : "Copy rating link"}
            </button>

            <button
              type="button"
              onClick={() => setShowQr((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100"
            >
              <QrCode className="h-3.5 w-3.5" />
              {showQr ? "Hide QR" : "Show QR"}
            </button>

            <Link
              href={`/review/${program.id}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-3.5 py-2 text-xs font-semibold text-zinc-900 hover:bg-zinc-200"
            >
              Preview page
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
        </div>

        {showQr && (
          <div className="flex flex-col items-center rounded-2xl border border-zinc-200 bg-[#F7F6F2] p-5 text-center">
            <div className="rounded-2xl bg-white p-3 shadow-xs">
              <QRCodeSVG value={reviewUrl} size={140} />
            </div>
            <p className="mt-2 text-xs font-semibold text-zinc-700">
              Customer Review Gate Link
            </p>
            <p className="mt-0.5 break-all text-[11px] text-zinc-500">
              {reviewUrl}
            </p>
          </div>
        )}
      </form>

      {/* Private Feedback Inbox */}
      <div className="rounded-3xl border border-black/10 bg-[#F4F2ED] p-5 shadow-2xs sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-800">
              <Inbox className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-zinc-950">
                Private Feedback Inbox
              </h2>
              <p className="text-xs text-zinc-500">
                Low-star ratings (1–3 stars) arrive here privately before Google.
              </p>
            </div>
          </div>

          <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-700">
            {reviews.filter((r) => !r.resolved).length} open
          </span>
        </div>

        {reviews.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-zinc-200 bg-[#F7F6F2] p-8 text-center">
            <MessageSquareHeart className="mx-auto h-6 w-6 text-zinc-400" />
            <p className="mt-2 text-sm font-semibold text-zinc-800">
              No private feedback yet
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              When a customer rates 1–3 stars on{" "}
              <Link href={`/review/${program.id}`} className="underline">
                your rating page
              </Link>
              , their note appears right here.
            </p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-zinc-100">
            {reviews.map((item) => (
              <div
                key={item.id}
                className={`py-4 transition-opacity ${
                  item.resolved ? "opacity-60" : ""
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700">
                      <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                      {item.rating}/5
                    </span>
                    <span className="text-sm font-bold text-zinc-950">
                      {item.customerName || "Customer"}
                    </span>
                    {item.customerPhone && (
                      <span className="text-xs text-zinc-500">
                        · {item.customerPhone}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleToggleResolved(item.id)}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold ${
                      item.resolved
                        ? "bg-emerald-50 text-emerald-700"
                        : "border border-zinc-200 text-zinc-700 hover:bg-zinc-100"
                    }`}
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    {item.resolved ? "Resolved" : "Mark resolved"}
                  </button>
                </div>

                <p className="mt-2 text-sm leading-relaxed text-zinc-700">
                  &ldquo;{item.feedback}&rdquo;
                </p>
                <p className="mt-1 text-[11px] text-zinc-400">
                  {new Date(item.createdAt).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
