"use client";

import { useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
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
  MapPin,
  MessageSquareHeart,
  QrCode,
  Search,
  Star,
} from "lucide-react";
import type { PrivateReviewFeedback, ReviewSettings } from "@/lib/merchant-data";
import {
  getGoogleMapsEmbedUrl,
  resolveReviewAndLocationInput,
} from "@/lib/reviews";
import type { LoyaltyProgram, Merchant } from "@/types/loyalty";

interface ReviewsClientProps {
  merchant: Merchant;
  program: LoyaltyProgram;
  initialSettings: ReviewSettings;
  initialPrivateReviews: PrivateReviewFeedback[];
  lanOrigin: string | null;
  googleMapsApiKey?: string;
}

export function ReviewsClient({
  merchant,
  program,
  initialSettings,
  initialPrivateReviews,
  lanOrigin,
  googleMapsApiKey = "",
}: ReviewsClientProps) {
  const [settings, setSettings] = useState<ReviewSettings>(initialSettings);
  const [locationInput, setLocationInput] = useState<string>(
    initialSettings.shopLocationQuery?.trim() ||
      initialSettings.googleReviewUrl?.trim() ||
      ""
  );
  const [previewQuery, setPreviewQuery] = useState<string>(
    initialSettings.shopLocationQuery?.trim() ||
      initialSettings.googleReviewUrl?.trim() ||
      ""
  );
  const [reviews, setReviews] = useState<PrivateReviewFeedback[]>(
    initialPrivateReviews
  );
  const [isSaving, setIsSaving] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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

  const resolvedPreview = useMemo(
    () =>
      resolveReviewAndLocationInput(
        locationInput,
        settings.shopLocationQuery || ""
      ),
    [locationInput, settings.shopLocationQuery]
  );

  const mapEmbedUrl = useMemo(
    () => getGoogleMapsEmbedUrl(previewQuery, googleMapsApiKey),
    [previewQuery, googleMapsApiKey]
  );

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }

  async function persistSettings(next: ReviewSettings) {
    setErrorMsg(null);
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
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(errData.error || "Could not save review settings.");
      }
      flash("Review settings saved");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save.");
    } finally {
      setIsSaving(false);
    }
  }

  function handlePreviewOnMap() {
    const query = locationInput.trim() || merchant.shop_name;
    setPreviewQuery(query);
  }

  async function handleSaveForm(e: FormEvent) {
    e.preventDefault();
    const resolved = resolveReviewAndLocationInput(
      locationInput,
      settings.shopLocationQuery || ""
    );

    if (locationInput.trim()) {
      setPreviewQuery(
        resolved.shopLocationQuery || resolved.googleReviewUrl || locationInput.trim()
      );
    }

    await persistSettings({
      ...settings,
      googleReviewUrl: resolved.googleReviewUrl,
      shopLocationQuery: resolved.shopLocationQuery,
    });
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
        <div className="fixed right-4 top-20 z-50 flex items-center gap-1.5 rounded-full bg-[#111827] px-4 py-2 text-xs font-semibold text-white shadow-lg">
          <Check className="h-3.5 w-3.5 text-[#059669]" />
          {toast}
        </div>
      )}

      <Link
        href="/dashboard/shop"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4B5563] hover:text-[#0F766E]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Shop Hub
      </Link>

      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0F766E]/20 bg-[#F0FDFA] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
          <Star className="h-3 w-3 fill-[#D97706] text-[#D97706]" />
          Smart Google Reviews Gate
        </span>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#111827]">
          Reviews
        </h1>
        <p className="mt-1 text-sm text-[#4B5563]">
          4 &amp; 5 stars go straight to Google Reviews. 1–3 stars come privately
          to your inbox first.
        </p>
      </div>

      {/* Merchant Settings Form */}
      <form
        onSubmit={(e) => void handleSaveForm(e)}
        className="space-y-5 rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-5 shadow-xs sm:p-6"
      >
        <div>
          <label
            htmlFor="google-review-url"
            className="block text-xs font-semibold uppercase tracking-wider text-[#4B5563]"
          >
            Google Business Review Link or Shop Location
          </label>
          <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4B5563]" />
              <input
                id="google-review-url"
                type="text"
                value={locationInput}
                onChange={(e) => setLocationInput(e.target.value)}
                placeholder="7GWQ+HFR Gagan enterprises, Doddaballapura or https://g.page/r/.../review"
                className="w-full rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] py-3 pl-10 pr-4 text-sm text-[#111827] outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15"
              />
            </div>

            <button
              type="button"
              onClick={handlePreviewOnMap}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] px-4 py-3 text-xs font-bold text-[#111827] transition-colors hover:bg-[#F0FDFA] hover:text-[#0F766E]"
            >
              <Search className="h-3.5 w-3.5" />
              Find / Preview on Map
            </button>
          </div>
          <p className="mt-1.5 text-xs text-[#4B5563]">
            Tip: Paste your Google Business{" "}
            <strong className="font-semibold text-[#111827]">Ask for reviews</strong>{" "}
            link or a{" "}
            <code>https://search.google.com/local/writereview?placeid=...</code>{" "}
            link to open the Google star-rating submission box directly. Plain-text
            addresses, shop names, or Plus Codes open your Google Maps listing.
          </p>

          {resolvedPreview.googleReviewUrl && (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] bg-[#F8F9FA] px-3 py-2 text-[11px] text-[#4B5563]">
              <span className="min-w-0 truncate">
                <strong className="text-[#111827]">Resolved link:</strong>{" "}
                <span className="font-mono">{resolvedPreview.googleReviewUrl}</span>
              </span>
              <a
                href={resolvedPreview.googleReviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#0F766E] underline hover:text-[#115E59]"
              >
                Test link
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          )}
        </div>

        {/* Live Interactive Google Maps Embed Preview */}
        {mapEmbedUrl && (
          <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] shadow-2xs">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F8F9FA] px-4 py-2 text-[11px] font-semibold text-[#111827]">
              <span className="flex items-center gap-1.5 truncate">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#059669]" />
                Map Preview: {previewQuery}
              </span>
              {resolvedPreview.googleReviewUrl && (
                <a
                  href={resolvedPreview.googleReviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 text-[#0F766E] underline hover:text-[#115E59]"
                >
                  Open Maps
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            <iframe
              title={`Map preview for ${merchant.shop_name}`}
              src={mapEmbedUrl}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="h-56 w-full border-0"
            />
          </div>
        )}

        {errorMsg && (
          <div className="rounded-2xl border border-[#DC2626]/20 bg-red-50 px-4 py-2.5 text-xs text-[#DC2626]">
            {errorMsg}
          </div>
        )}

        {/* Ask after visit # toggle + count */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] p-4">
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
                settings.askAfterEnabled ? "bg-[#0F766E]" : "bg-[#E5E7EB]"
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                  settings.askAfterEnabled ? "left-5.5" : "left-0.5"
                }`}
              />
            </button>
            <div>
              <p className="text-sm font-bold text-[#111827]">Ask after visit #</p>
              <p className="text-xs text-[#4B5563]">
                Opens automatically when a customer completes their card or hits
                this visit count.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-[#4B5563]">Visit #</span>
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
              className="w-16 rounded-xl border border-[#E5E7EB] bg-[#FFFFFF] px-2.5 py-1.5 text-center text-sm font-bold text-[#111827] outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 rounded-full bg-[#0F766E] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#115E59] disabled:opacity-60"
          >
            {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Save review settings
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] px-3.5 py-2 text-xs font-semibold text-[#111827] hover:bg-[#F0FDFA] hover:text-[#0F766E]"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-[#059669]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? "Copied link" : "Copy rating link"}
            </button>

            <button
              type="button"
              onClick={() => setShowQr((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] px-3.5 py-2 text-xs font-semibold text-[#111827] hover:bg-[#F0FDFA] hover:text-[#0F766E]"
            >
              <QrCode className="h-3.5 w-3.5" />
              {showQr ? "Hide QR" : "Show QR"}
            </button>

            <Link
              href={`/review/${program.id}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F8F9FA] px-3.5 py-2 text-xs font-semibold text-[#111827] hover:bg-[#F0FDFA] hover:text-[#0F766E]"
            >
              Preview page
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
        </div>

        {showQr && (
          <div className="flex flex-col items-center rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] p-5 text-center">
            <div className="rounded-2xl bg-[#FFFFFF] p-3 shadow-xs">
              <QRCodeSVG value={reviewUrl} size={140} />
            </div>
            <p className="mt-2 text-xs font-semibold text-[#111827]">
              Customer Review Gate Link
            </p>
            <p className="mt-0.5 break-all text-[11px] text-[#4B5563]">
              {reviewUrl}
            </p>
          </div>
        )}
      </form>

      {/* Private Feedback Inbox */}
      <div className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-5 shadow-xs sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#F0FDFA] text-[#0F766E]">
              <Inbox className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-[#111827]">
                Private Feedback Inbox
              </h2>
              <p className="text-xs text-[#4B5563]">
                Low-star ratings (1–3 stars) arrive here privately before Google.
              </p>
            </div>
          </div>

          <span className="rounded-full bg-[#F8F9FA] border border-[#E5E7EB] px-3 py-1 text-xs font-semibold text-[#4B5563]">
            {reviews.filter((r) => !r.resolved).length} open
          </span>
        </div>

        {reviews.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-[#E5E7EB] bg-[#F8F9FA] p-8 text-center">
            <MessageSquareHeart className="mx-auto h-6 w-6 text-[#4B5563]" />
            <p className="mt-2 text-sm font-semibold text-[#111827]">
              No private feedback yet
            </p>
            <p className="mt-1 text-xs text-[#4B5563]">
              When a customer rates 1–3 stars on{" "}
              <Link href={`/review/${program.id}`} className="text-[#0F766E] underline">
                your rating page
              </Link>
              , their note appears right here.
            </p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-[#E5E7EB]">
            {reviews.map((item) => (
              <div
                key={item.id}
                className={`py-4 transition-opacity ${
                  item.resolved ? "opacity-60" : ""
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-[#D97706]">
                      <Star className="h-3 w-3 fill-[#D97706] text-[#D97706]" />
                      {item.rating}/5
                    </span>
                    <span className="text-sm font-bold text-[#111827]">
                      {item.customerName || "Customer"}
                    </span>
                    {item.customerPhone && (
                      <span className="text-xs text-[#4B5563]">
                        · {item.customerPhone}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleToggleResolved(item.id)}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold ${
                      item.resolved
                        ? "bg-emerald-50 text-[#059669]"
                        : "border border-[#E5E7EB] text-[#111827] hover:bg-[#F0FDFA] hover:text-[#0F766E]"
                    }`}
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    {item.resolved ? "Resolved" : "Mark resolved"}
                  </button>
                </div>

                <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
                  &ldquo;{item.feedback}&rdquo;
                </p>
                <p className="mt-1 text-[11px] text-[#9CA3AF]">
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
