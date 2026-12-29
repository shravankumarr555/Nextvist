"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  Sparkles,
  Stamp,
} from "lucide-react";
import type { CustomerPass, LoyaltyProgram, Merchant } from "@/types/loyalty";
import { getContrastTextColor, normalizeHex } from "@/lib/colors";
import { WebPushOptInButton } from "./WebPushOptInButton";

interface KioskCustomerStampClientProps {
  token: string;
  merchant: Merchant;
  program: LoyaltyProgram;
  googleReviewUrl?: string;
  vapidPublicKey?: string;
}

export function KioskCustomerStampClient({
  token,
  merchant,
  program,
  googleReviewUrl = "",
  vapidPublicKey = "",
}: KioskCustomerStampClientProps) {
  const [savedPass, setSavedPass] = useState<CustomerPass | null>(null);
  const [tab, setTab] = useState<"returning" | "new">("returning");

  const [query, setQuery] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cooldownMsg, setCooldownMsg] = useState<string | null>(null);
  const [stampedPass, setStampedPass] = useState<CustomerPass | null>(null);

  const bg = normalizeHex(merchant.brand_color);
  const fg = getContrastTextColor(bg);
  const storageKey = `nextvisit_pass_${program.id}`;

  useEffect(() => {
    let cancelled = false;
    let storedId = "";
    try {
      storedId =
        localStorage.getItem(storageKey) ??
        localStorage.getItem(`fourthvisit_pass_${program.id}`) ??
        "";
    } catch {
      storedId = "";
    }

    if (!storedId) {
      return;
    }

    fetch(`/api/passes/${encodeURIComponent(storedId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { pass?: CustomerPass } | null) => {
        if (!cancelled && data?.pass && data.pass.program_id === program.id) {
          setSavedPass(data.pass);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [program.id, storageKey]);

  async function submitStamp(payload: {
    passId?: string;
    query?: string;
    customerName?: string;
    customerPhone?: string;
  }) {
    setIsSubmitting(true);
    setErrorMsg(null);
    setCooldownMsg(null);

    try {
      const res = await fetch("/api/kiosk/stamp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, ...payload }),
      });

      const data = (await res.json()) as {
        pass?: CustomerPass;
        error?: string;
        code?: string;
      };

      if (res.status === 429 || data.code === "COOLDOWN_ACTIVE") {
        if (data.pass) {
          setSavedPass(data.pass);
        }
        setCooldownMsg(
          data.error ||
            "Already stamped recently — please wait before stamping again."
        );
        return;
      }

      if (!res.ok || !data.pass) {
        throw new Error(data.error || "Could not collect stamp.");
      }

      try {
        localStorage.setItem(storageKey, data.pass.id);
      } catch {
        // Ignore storage error
      }

      setStampedPass(data.pass);
      setSavedPass(data.pass);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not collect stamp."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    if (tab === "returning") {
      void submitStamp({ query });
    } else {
      void submitStamp({ customerName, customerPhone });
    }
  }

  const initials =
    merchant.shop_name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("") || "NV";

  return (
    <div className="min-h-screen bg-[#2C2830] px-4 py-8 text-[#F8F7FA]">
      <div className="mx-auto w-full max-w-md space-y-5">
        {/* Shop Banner */}
        <div className="rounded-3xl border border-[#F3BF4C]/25 bg-gradient-to-br from-[#6B587C] to-[#4A3C57] p-6 text-center text-[#F8F7FA] shadow-xl">
          {merchant.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={merchant.logo_url}
              alt={merchant.shop_name}
              className="mx-auto h-14 w-14 rounded-2xl object-cover ring-2 ring-[#F3BF4C]/60"
            />
          ) : (
            <span
              className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl text-base font-extrabold ring-2 ring-[#F3BF4C]/60"
              style={{ backgroundColor: bg, color: fg }}
            >
              {initials}
            </span>
          )}
          <h1 className="mt-3 text-xl font-extrabold tracking-tight text-[#F8F7FA]">
            {merchant.shop_name}
          </h1>
          <p className="mt-1 text-xs text-[#C5BCD0]">
            {program.stamps_required} stamps →{" "}
            <span className="font-bold text-[#F3BF4C]">
              {program.reward_title}
            </span>
          </p>
        </div>

        {/* Main Card */}
        <div className="rounded-3xl border border-[#6B587C]/55 bg-[#362F3D] p-6 shadow-xl">
          {stampedPass ? (
            <div className="text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#F3BF4C] text-[#2C2830]">
                <CheckCircle2 className="h-8 w-8" />
              </span>
              <h2 className="mt-3 text-2xl font-extrabold text-[#F8F7FA]">
                Stamp Collected! (+1)
              </h2>
              <p className="mt-1 text-sm text-[#C5BCD0]">
                {stampedPass.customer_name} now has{" "}
                <strong className="text-[#F3BF4C]">
                  {stampedPass.current_stamps} / {program.stamps_required}
                </strong>{" "}
                stamps.
              </p>

              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {Array.from({ length: program.stamps_required }).map((_, i) => {
                  const filled = i < stampedPass.current_stamps;
                  return (
                    <span
                      key={i}
                      className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
                        filled
                          ? "bg-[#F3BF4C] text-[#2C2830] shadow-xs"
                          : "border border-[#6B587C]/60 bg-[#2C2830] text-[#C5BCD0]"
                      }`}
                    >
                      {filled ? "✓" : i + 1}
                    </span>
                  );
                })}
              </div>

              <div className="mt-6 space-y-2.5 text-left">
                <WebPushOptInButton
                  customerId={stampedPass.id}
                  cardId={program.id}
                  shopName={merchant.shop_name}
                  locationId={stampedPass.location_id}
                  vapidPublicKey={vapidPublicKey}
                />

                <Link
                  href={`/join/${program.id}?passId=${encodeURIComponent(
                    stampedPass.id
                  )}`}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#6B587C] bg-[#6B587C] px-5 py-3.5 text-sm font-bold text-[#F8F7FA] hover:bg-[#7A648D]"
                >
                  <Sparkles className="h-4 w-4 text-[#F3BF4C]" />
                  Open My Loyalty Card &amp; Wallet
                </Link>

                {googleReviewUrl && (
                  <a
                    href={googleReviewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#6B587C]/60 bg-[#2C2830] px-5 py-3 text-xs font-bold text-[#F8F7FA] hover:bg-[#6B587C]"
                  >
                    Leave a Google Review
                    <ExternalLink className="h-3.5 w-3.5 text-[#F3BF4C]" />
                  </a>
                )}
              </div>
            </div>
          ) : cooldownMsg ? (
            <div className="text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F3BF4C]/20 text-[#F3BF4C]">
                <Clock className="h-6 w-6" />
              </span>
              <h2 className="mt-3 text-lg font-extrabold text-[#F8F7FA]">
                Already stamped recently
              </h2>
              <p className="mt-1.5 text-sm text-[#C5BCD0]">{cooldownMsg}</p>
              {savedPass && (
                <Link
                  href={`/join/${program.id}?passId=${encodeURIComponent(
                    savedPass.id
                  )}`}
                  className="mt-5 inline-flex w-full items-center justify-center rounded-full bg-[#6B587C] px-5 py-3 text-xs font-bold text-[#F8F7FA] hover:bg-[#7A648D]"
                >
                  View My Card ({savedPass.current_stamps} /{" "}
                  {program.stamps_required})
                </Link>
              )}
            </div>
          ) : savedPass ? (
            <div className="text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#6B587C]/50 text-[#F3BF4C] shadow-2xs">
                <Stamp className="h-6 w-6" />
              </span>
              <h2 className="mt-3 text-xl font-extrabold text-[#F8F7FA]">
                Welcome back, {savedPass.customer_name}!
              </h2>
              <p className="mt-1 text-sm text-[#C5BCD0]">
                Current progress:{" "}
                <strong className="text-[#F3BF4C]">
                  {savedPass.current_stamps} / {program.stamps_required}
                </strong>{" "}
                stamps
              </p>

              {errorMsg && (
                <div className="mt-4 rounded-2xl border border-red-400/40 bg-red-950/50 px-4 py-3 text-xs font-medium text-red-200">
                  {errorMsg}
                </div>
              )}

              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void submitStamp({ passId: savedPass.id })}
                className="btn-3d-gold mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-4 text-base font-extrabold disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Stamping...
                  </>
                ) : (
                  <>Collect +1 Stamp</>
                )}
              </button>

              <button
                type="button"
                onClick={() => setSavedPass(null)}
                className="mt-4 text-xs font-semibold text-[#C5BCD0] underline hover:text-[#F3BF4C]"
              >
                Use a different phone number
              </button>
            </div>
          ) : (
            <div>
              <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#2C2830] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setTab("returning");
                    setErrorMsg(null);
                  }}
                  className={`rounded-xl py-2 text-xs font-bold transition-colors ${
                    tab === "returning"
                      ? "bg-[#6B587C] text-[#F8F7FA]"
                      : "text-[#C5BCD0] hover:text-[#F8F7FA]"
                  }`}
                >
                  I have a card
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab("new");
                    setErrorMsg(null);
                  }}
                  className={`rounded-xl py-2 text-xs font-bold transition-colors ${
                    tab === "new"
                      ? "bg-[#6B587C] text-[#F8F7FA]"
                      : "text-[#C5BCD0] hover:text-[#F8F7FA]"
                  }`}
                >
                  New customer
                </button>
              </div>

              {errorMsg && (
                <div className="mt-4 rounded-2xl border border-red-400/40 bg-red-950/50 px-4 py-3 text-xs font-medium text-red-200">
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleFormSubmit} className="mt-4 space-y-3.5">
                {tab === "returning" ? (
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#C5BCD0]">
                      Phone number or 6-letter code
                    </label>
                    <input
                      type="text"
                      required
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="e.g. 9876543210 or Q7K2ZD"
                      className="mt-1.5 w-full rounded-2xl border border-[#6B587C]/60 bg-[#2C2830] px-4 py-3.5 text-sm font-semibold text-[#F8F7FA] placeholder:text-[#C5BCD0]/55 outline-none focus:border-[#F3BF4C]"
                    />
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-[#C5BCD0]">
                        Your name
                      </label>
                      <input
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Alex"
                        className="mt-1.5 w-full rounded-2xl border border-[#6B587C]/60 bg-[#2C2830] px-4 py-3 text-sm font-semibold text-[#F8F7FA] placeholder:text-[#C5BCD0]/55 outline-none focus:border-[#F3BF4C]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-[#C5BCD0]">
                        Phone number
                      </label>
                      <input
                        type="tel"
                        required
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="98765 43210"
                        className="mt-1.5 w-full rounded-2xl border border-[#6B587C]/60 bg-[#2C2830] px-4 py-3 text-sm font-semibold text-[#F8F7FA] placeholder:text-[#C5BCD0]/55 outline-none focus:border-[#F3BF4C]"
                      />
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-3d-gold inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-extrabold disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Collecting stamp...
                    </>
                  ) : tab === "returning" ? (
                    "Collect +1 Stamp"
                  ) : (
                    "Create Card & Collect +1 Stamp"
                  )}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
