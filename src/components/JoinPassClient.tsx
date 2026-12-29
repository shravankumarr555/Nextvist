"use client";

import { resolveReviewAndLocationInput } from "@/lib/reviews";
import { WebPushOptInButton } from "./WebPushOptInButton";

import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Gift,
  Loader2,
  RefreshCw,
  Share2,
  Smartphone,
  Sparkles,
  Star,
  UserPlus,
  Wallet,
} from "lucide-react";
import type {
  CustomerPass,
  LoyaltyProgram,
  Merchant,
  WalletPassResult,
} from "@/types/loyalty";
import { getMemberCode, normalizeHex } from "@/lib/colors";
import { Futuristic3DCard } from "./Futuristic3DCard";

interface JoinPassClientProps {
  merchant: Merchant;
  program: LoyaltyProgram;
  initialPass: CustomerPass | null;
  initialWallet: WalletPassResult | null;
  mockWalletMode: boolean;
  refPassId?: string | null;
  referrerName?: string | null;
  referralEnabled?: boolean;
  referralBonusStamps?: number;
  googleReviewUrl?: string;
  shopLocationQuery?: string;
  askAfterEnabled?: boolean;
  askAfterVisit?: number;
  locationId?: string | null;
  vapidPublicKey?: string;
}

function downloadBase64Pkpass(base64Data: string, fileName: string) {
  const cleaned = base64Data.replace(
    /^data:application\/vnd\.apple\.pkpass;base64,/i,
    ""
  );
  const binaryString = atob(cleaned);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: "application/vnd.apple.pkpass" });
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 4000);
}

export function JoinPassClient({
  merchant,
  program,
  initialPass,
  initialWallet,
  mockWalletMode,
  refPassId = null,
  referrerName = null,
  referralEnabled = true,
  referralBonusStamps = 1,
  googleReviewUrl = "",
  shopLocationQuery = "",
  askAfterEnabled = true,
  askAfterVisit = 2,
  locationId = null,
  vapidPublicKey = "",
}: JoinPassClientProps) {
  const router = useRouter();
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [pass, setPass] = useState<CustomerPass | null>(initialPass);
  const [wallet, setWallet] = useState<WalletPassResult | null>(
    initialWallet ??
      (initialPass
        ? {
            walletPassId:
              initialPass.wallet_pass_id ||
              `mock_pass_${initialPass.id.replace(/-/g, "").slice(0, 12)}`,
            serialNumber:
              initialPass.wallet_pass_id ||
              `mock_pass_${initialPass.id.replace(/-/g, "").slice(0, 12)}`,
            appleWalletUrl: `#mock-apple-wallet-${initialPass.id}`,
            googleWalletUrl: `#mock-google-wallet-${initialPass.id}`,
            googleSaveUrl: `#mock-google-wallet-${initialPass.id}`,
            applePass: null,
            shareUrl: `#mock-share-${initialPass.id}`,
            isMock: mockWalletMode,
            provider: mockWalletMode ? "mock" : "walletwallet",
            updatedAt: initialPass.created_at,
          }
        : null)
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [walletNotice, setWalletNotice] = useState<string | null>(null);
  const [referralBanner, setReferralBanner] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [autoRedirectCancelled, setAutoRedirectCancelled] = useState(false);
  const [lastAnimatedStampIdx, setLastAnimatedStampIdx] = useState<
    number | null
  >(null);

  const clientOrigin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => ""
  );

  const isCardCompleted = Boolean(
    pass && pass.current_stamps >= program.stamps_required
  );
  const isVisitMilestoneHit = Boolean(
    pass && askAfterEnabled && pass.current_stamps >= askAfterVisit
  );
  const shouldPromptReview = Boolean(
    pass && (isCardCompleted || isVisitMilestoneHit)
  );
  const resolvedGoogleReviewUrl = resolveReviewAndLocationInput(
    googleReviewUrl || shopLocationQuery || "",
    shopLocationQuery || ""
  ).googleReviewUrl;
  const gateReviewPath = `/review/${program.id}`;
  const directGoogleHref = resolvedGoogleReviewUrl || gateReviewPath;

  // Automatically navigate to the review gate 2 seconds after card completion (or visit milestone)
  useEffect(() => {
    if (!pass || !shouldPromptReview || autoRedirectCancelled) return;
    const seenKey = `nextvisit_review_auto_${pass.id}_${
      isCardCompleted ? "complete" : `v${askAfterVisit}`
    }`;
    try {
      if (sessionStorage.getItem(seenKey)) return;
      sessionStorage.setItem(seenKey, "1");
    } catch {
      // Continue even if sessionStorage is unavailable
    }

    const timer = setTimeout(() => {
      router.push(gateReviewPath);
    }, 2000);

    return () => clearTimeout(timer);
  }, [
    pass,
    shouldPromptReview,
    autoRedirectCancelled,
    isCardCompleted,
    askAfterVisit,
    gateReviewPath,
    router,
  ]);

  const brandBg = normalizeHex(merchant.brand_color, "#14213D");
  const storageKey = `nextvisit_pass_${program.id}`;
  const legacyStorageKey = `fourthvisit_pass_${program.id}`;

  useEffect(() => {
    if (pass) {
      try {
        localStorage.setItem(storageKey, pass.id);
        if (wallet && !wallet.isMock && (wallet.googleSaveUrl || wallet.shareUrl || wallet.applePass)) {
          localStorage.setItem(
            `nextvisit_wallet_${pass.id}`,
            JSON.stringify(wallet)
          );
        }
      } catch {
        // Ignore storage errors
      }
      return;
    }

    try {
      const savedPassId =
        localStorage.getItem(storageKey) ??
        localStorage.getItem(legacyStorageKey);
      if (!savedPassId) return;

      void fetch(`/api/passes/${encodeURIComponent(savedPassId)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then(
          (
            data: { pass?: CustomerPass; wallet?: WalletPassResult } | null
          ) => {
            if (data?.pass && data.pass.program_id === program.id) {
              setPass(data.pass);
              let cachedWallet: WalletPassResult | null = null;
              try {
                const rawCached = localStorage.getItem(
                  `nextvisit_wallet_${data.pass.id}`
                );
                if (rawCached) {
                  cachedWallet = JSON.parse(rawCached) as WalletPassResult;
                }
              } catch {
                cachedWallet = null;
              }

              const serverWallet = data.wallet ?? null;
              setWallet(
                serverWallet &&
                  (serverWallet.googleSaveUrl ||
                    serverWallet.applePass ||
                    serverWallet.shareUrl ||
                    serverWallet.isMock)
                  ? {
                      ...serverWallet,
                      googleSaveUrl:
                        serverWallet.googleSaveUrl ||
                        cachedWallet?.googleSaveUrl ||
                        "",
                      googleWalletUrl:
                        serverWallet.googleWalletUrl ||
                        cachedWallet?.googleWalletUrl ||
                        "",
                      applePass:
                        serverWallet.applePass ||
                        cachedWallet?.applePass ||
                        null,
                      shareUrl:
                        serverWallet.shareUrl || cachedWallet?.shareUrl || "",
                    }
                  : cachedWallet ?? {
                      walletPassId:
                        data.pass.wallet_pass_id ||
                        `mock_pass_${data.pass.id.replace(/-/g, "").slice(0, 12)}`,
                      serialNumber:
                        data.pass.wallet_pass_id ||
                        `mock_pass_${data.pass.id.replace(/-/g, "").slice(0, 12)}`,
                      appleWalletUrl: `#mock-apple-wallet-${data.pass.id}`,
                      googleWalletUrl: `#mock-google-wallet-${data.pass.id}`,
                      googleSaveUrl: `#mock-google-wallet-${data.pass.id}`,
                      applePass: null,
                      shareUrl: `#mock-share-${data.pass.id}`,
                      isMock: mockWalletMode,
                      provider: mockWalletMode ? "mock" : "walletwallet",
                      updatedAt: data.pass.created_at,
                    }
              );
            }
          }
        )
        .catch(() => {});
    } catch {
      // Ignore storage errors
    }
  }, [pass, wallet, program.id, storageKey, legacyStorageKey, mockWalletMode]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setWalletNotice(null);
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/passes/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          programId: program.id,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          dateOfBirth: dateOfBirth.trim() || null,
          ...(refPassId ? { refPassId } : {}),
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        pass?: CustomerPass;
        wallet?: WalletPassResult;
        referralApplied?: boolean;
        referralBonus?: number;
        referrerName?: string | null;
      };

      if (!res.ok || !data.pass) {
        throw new Error(data.error || "Could not create your loyalty pass.");
      }

      setPass(data.pass);
      setWallet(data.wallet ?? null);
      if (data.referralApplied && data.referralBonus) {
        setReferralBanner(
          `Bonus unlocked! You and ${
            data.referrerName || "your friend"
          } each received +${data.referralBonus} stamp${
            data.referralBonus > 1 ? "s" : ""
          }.`
        );
      }

      const url = new URL(window.location.href);
      url.searchParams.set("passId", data.pass.id);
      window.history.replaceState({}, "", url.toString());
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to join loyalty program."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleRefreshPass() {
    if (!pass) return;
    setIsRefreshing(true);
    try {
      const res = await fetch(`/api/passes/${encodeURIComponent(pass.id)}`);
      if (res.ok) {
        const data = (await res.json()) as {
          pass?: CustomerPass;
          wallet?: WalletPassResult;
        };
        if (data.pass) {
          if (data.pass.current_stamps > pass.current_stamps) {
            setLastAnimatedStampIdx(Math.max(0, data.pass.current_stamps - 1));
          }
          setPass(data.pass);
        }
        if (data.wallet) {
          setWallet((prev) => ({
            ...data.wallet!,
            googleSaveUrl:
              data.wallet!.googleSaveUrl || prev?.googleSaveUrl || "",
            googleWalletUrl:
              data.wallet!.googleWalletUrl || prev?.googleWalletUrl || "",
            applePass: data.wallet!.applePass || prev?.applePass || null,
            shareUrl: data.wallet!.shareUrl || prev?.shareUrl || "",
          }));
        }
      }
    } finally {
      setIsRefreshing(false);
    }
  }

  function handleWalletClick(platform: "apple" | "google") {
    if (!wallet || !pass) return;
    setWalletNotice(null);

    if (wallet.isMock) {
      setWalletNotice(
        `${
          platform === "apple" ? "Apple Wallet (.pkpass)" : "Google Wallet"
        } pass generated in MOCK_WALLET_MODE (ID: ${
          wallet.serialNumber || wallet.walletPassId
        }). Show this QR code at the register, or set MOCK_WALLET_MODE=false and WALLET_API_KEY in .env.local for live WalletWallet passes.`
      );
      return;
    }

    if (platform === "google") {
      const targetUrl =
        wallet.googleSaveUrl || wallet.googleWalletUrl || wallet.shareUrl;
      if (!targetUrl || targetUrl.startsWith("#")) {
        setWalletNotice(
          "Google Wallet save URL is unavailable for this pass right now."
        );
        return;
      }
      window.open(targetUrl, "_blank", "noopener,noreferrer");
      return;
    }

    // Apple Wallet flow: open shareUrl on mobile iOS/Android for native install,
    // or download/open signed .pkpass directly.
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (isMobile && wallet.shareUrl && wallet.shareUrl.startsWith("http")) {
      window.open(wallet.shareUrl, "_blank", "noopener,noreferrer");
      return;
    }

    if (wallet.applePass) {
      const safeSlug =
        merchant.shop_name.toLowerCase().replace(/[^a-z0-9]+/g, "-") ||
        "nextvisit";
      downloadBase64Pkpass(wallet.applePass, `${safeSlug}-loyalty.pkpass`);
      return;
    }

    if (wallet.shareUrl && wallet.shareUrl.startsWith("http")) {
      window.open(wallet.shareUrl, "_blank", "noopener,noreferrer");
      return;
    }

    const link = document.createElement("a");
    link.href = `/api/passes/${encodeURIComponent(pass.id)}/pkpass`;
    link.download = `nextvisit-${pass.id.slice(0, 8)}.pkpass`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  const personalReferralUrl = pass
    ? `${clientOrigin}/join/${program.id}?ref=${pass.id}`
    : "";

  async function handleShareInvite() {
    if (!personalReferralUrl) return;
    const shareText = `Join ${merchant.shop_name}'s loyalty card and we both get +${referralBonusStamps} bonus stamp${
      referralBonusStamps > 1 ? "s" : ""
    }!`;

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `${merchant.shop_name} Loyalty Invite`,
          text: shareText,
          url: personalReferralUrl,
        });
        return;
      } catch {
        // Fall through to copy
      }
    }

    try {
      await navigator.clipboard.writeText(personalReferralUrl);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2200);
    } catch {
      // Ignore clipboard failures
    }
  }

  async function handleCopyInvite() {
    if (!personalReferralUrl) return;
    try {
      await navigator.clipboard.writeText(personalReferralUrl);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2200);
    } catch {
      // Ignore clipboard failures
    }
  }

  return (
    <div className="min-h-screen bg-[#2C2830] text-[#F8F7FA]">
      {/* Shop Brand Banner (Dusty Purple & Charcoal Luxury Header) */}
      <div className="relative overflow-hidden bg-gradient-to-b from-[#6B587C] via-[#544463] to-[#2C2830] px-4 pb-16 pt-10 text-center text-[#F8F7FA]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 h-56 w-72 -translate-x-1/2 rounded-full bg-[#F3BF4C]/20 blur-3xl"
        />
        <div className="relative mx-auto flex max-w-md flex-col items-center">
          {merchant.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={merchant.logo_url}
              alt={merchant.shop_name}
              className="h-16 w-16 rounded-2xl bg-white object-cover shadow-md ring-2 ring-[#F3BF4C]/70"
            />
          ) : (
            <div
              className="flex h-16 w-16 items-center justify-center rounded-2xl text-lg font-extrabold tracking-wider text-[#F8F7FA] shadow-md ring-2 ring-[#F3BF4C]/70"
              style={{ backgroundColor: brandBg }}
            >
              {merchant.shop_name.slice(0, 2).toUpperCase()}
            </div>
          )}

          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[#F8F7FA]">
            {merchant.shop_name}
          </h1>
          <p className="mt-1.5 text-sm text-[#C5BCD0]">
            Collect {program.stamps_required} stamps to unlock{" "}
            <span className="font-bold text-[#F3BF4C] underline decoration-[#F3BF4C]/55 underline-offset-4">
              {program.reward_title}
            </span>
          </p>
        </div>
      </div>

      {/* Main Mobile Container */}
      <div className="relative z-10 mx-auto -mt-10 max-w-md px-4 pb-16">
        {!pass ? (
          <div className="rounded-3xl border border-[#6B587C]/55 bg-[#362F3D] p-6 shadow-2xl sm:p-8">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F3BF4C]">
              <Sparkles className="h-3.5 w-3.5" />
              Instant digital card
            </div>
            <h2 className="mt-2 text-xl font-extrabold tracking-tight text-[#F8F7FA]">
              Get your loyalty pass
            </h2>
            <p className="mt-1 text-sm text-[#C5BCD0]">
              No app download required. Takes 10 seconds.
            </p>

            {refPassId && referralEnabled && (
              <div className="mt-4 flex items-center gap-2.5 rounded-2xl border border-[#F3BF4C]/35 bg-[#F3BF4C]/12 px-4 py-3 text-xs font-semibold text-[#F8F7FA]">
                <Gift className="h-4 w-4 shrink-0 text-[#F3BF4C]" />
                <span>
                  Invited by {referrerName || "a friend"}! Join today and you
                  both earn +{referralBonusStamps} bonus stamp
                  {referralBonusStamps > 1 ? "s" : ""}.
                </span>
              </div>
            )}

            {errorMsg && (
              <div className="mt-4 rounded-2xl border border-red-400/40 bg-red-950/50 px-4 py-3 text-xs text-red-200">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="customer-name"
                  className="block text-xs font-bold uppercase tracking-wider text-[#C5BCD0]"
                >
                  Your name
                </label>
                <input
                  id="customer-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="mt-1.5 w-full rounded-2xl border border-[#6B587C]/55 bg-[#2C2830] px-4 py-3.5 text-sm font-medium text-[#F8F7FA] placeholder:text-[#C5BCD0]/50 outline-none focus:border-[#F3BF4C]"
                />
              </div>

              <div>
                <label
                  htmlFor="customer-phone"
                  className="block text-xs font-bold uppercase tracking-wider text-[#C5BCD0]"
                >
                  Phone number
                </label>
                <input
                  id="customer-phone"
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+1 (555) 234-5678"
                  className="mt-1.5 w-full rounded-2xl border border-[#6B587C]/55 bg-[#2C2830] px-4 py-3.5 text-sm font-medium text-[#F8F7FA] placeholder:text-[#C5BCD0]/50 outline-none focus:border-[#F3BF4C]"
                />
              </div>

              <div>
                <label
                  htmlFor="customer-dob"
                  className="block text-xs font-bold uppercase tracking-wider text-[#C5BCD0]"
                >
                  Date of Birth (optional — for birthday rewards)
                </label>
                <input
                  id="customer-dob"
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  max={new Date().toISOString().split("T")[0]}
                  className="mt-1.5 w-full rounded-2xl border border-[#6B587C]/55 bg-[#2C2830] px-4 py-3.5 text-sm font-medium text-[#F8F7FA] outline-none focus:border-[#F3BF4C] [color-scheme:dark]"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="btn-3d-gold inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-4 text-sm font-extrabold disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Creating your pass...
                  </>
                ) : (
                  <>
                    <Wallet className="h-4 w-4" />
                    Create my digital card
                  </>
                )}
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="rounded-3xl border border-[#6B587C]/55 bg-[#362F3D] p-5 shadow-2xl">
              <div className="mb-4 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F3BF4C]/35 bg-[#F3BF4C]/15 px-3 py-1 text-xs font-semibold text-[#F3BF4C]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Pass ready
                </span>

                <button
                  type="button"
                  onClick={handleRefreshPass}
                  disabled={isRefreshing}
                  className="inline-flex items-center gap-1 rounded-full border border-[#6B587C]/60 bg-[#2C2830] px-3 py-1 text-xs font-semibold text-[#F8F7FA] transition-colors hover:bg-[#6B587C]"
                >
                  <RefreshCw
                    className={`h-3 w-3 text-[#F3BF4C] ${
                      isRefreshing ? "animate-spin" : ""
                    }`}
                  />
                  Refresh
                </button>
              </div>

              <Futuristic3DCard
                shopName={merchant.shop_name}
                brandColor={merchant.brand_color}
                logoUrl={merchant.logo_url}
                stampsRequired={program.stamps_required}
                currentStamps={pass.current_stamps}
                rewardTitle={program.reward_title}
                memberName={pass.customer_name}
                memberCode={getMemberCode(pass.id)}
                qrValue={pass.id}
                theme="obsidian"
                showSimulateButton={false}
                notificationText={null}
                lastAnimatedIndex={lastAnimatedStampIdx}
              />

              <p className="mt-4 text-center text-xs text-[#C5BCD0]">
                Tilt the card or show this QR code to staff at checkout to earn stamps.
              </p>
            </div>

            {/* Automatic Card Complete / Milestone Review Banner */}
            {shouldPromptReview && (
              <div className="rounded-3xl border border-[#F3BF4C]/45 bg-[#6B587C]/45 p-5 shadow-sm">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F3BF4C] text-[#2C2830]">
                    <Star className="h-5 w-5 fill-[#2C2830]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-extrabold text-[#F8F7FA]">
                      {isCardCompleted
                        ? "Card Complete! Opening Google Review..."
                        : `Enjoyed visit #${pass.current_stamps}? Rate your visit`}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#C5BCD0]">
                      {isCardCompleted
                        ? `You unlocked ${program.reward_title} at ${merchant.shop_name}. Share a quick rating!`
                        : `Tell ${merchant.shop_name} how your visit went—4 & 5 stars go straight to Google Reviews.`}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <a
                    href={directGoogleHref}
                    target={googleReviewUrl.trim() ? "_blank" : undefined}
                    rel={googleReviewUrl.trim() ? "noopener noreferrer" : undefined}
                    onClick={() => setAutoRedirectCancelled(true)}
                    className="btn-3d-gold inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-extrabold"
                  >
                    Leave a Google Review
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>

                  <Link
                    href={gateReviewPath}
                    onClick={() => setAutoRedirectCancelled(true)}
                    className="inline-flex items-center justify-center rounded-full border border-[#6B587C] bg-[#2C2830] px-4 py-2.5 text-xs font-bold text-[#F8F7FA] hover:bg-[#6B587C]"
                  >
                    1–5 Star Rating
                  </Link>
                </div>
              </div>
            )}

            {/* Apple & Google Wallet Actions */}
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleWalletClick("google");
                }}
                className="btn-3d-gold inline-flex items-center justify-center gap-2 rounded-full px-5 py-3.5 text-sm font-extrabold"
              >
                <Wallet className="h-4 w-4" />
                Save to Google Wallet
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleWalletClick("apple");
                }}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-[#6B587C] bg-[#6B587C] px-5 py-3.5 text-sm font-bold text-[#F8F7FA] shadow-sm transition-all hover:bg-[#7A648D] active:scale-[0.99]"
              >
                <Smartphone className="h-4 w-4 text-[#F3BF4C]" />
                Add to Apple Wallet
              </button>
            </div>

            {pass && (
              <WebPushOptInButton
                customerId={pass.id}
                cardId={program.id}
                shopName={merchant.shop_name}
                locationId={pass.location_id ?? locationId}
                vapidPublicKey={vapidPublicKey}
              />
            )}

            {resolvedGoogleReviewUrl && (
              <div className="flex flex-col gap-3 rounded-3xl border border-[#6B587C]/50 bg-[#362F3D] p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-bold text-[#F8F7FA]">
                    Enjoying {merchant.shop_name}?
                  </p>
                  <p className="mt-0.5 text-xs text-[#C5BCD0]">
                    Tap anytime to share a Google review for {merchant.shop_name}.
                  </p>
                </div>
                <a
                  href={resolvedGoogleReviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#6B587C] bg-[#6B587C] px-4 py-2.5 text-xs font-bold text-[#F8F7FA] shadow-xs transition-colors hover:bg-[#7A648D]"
                >
                  Leave a Google Review
                  <ExternalLink className="h-3.5 w-3.5 text-[#F3BF4C]" />
                </a>
              </div>
            )}

            {walletNotice && (
              <div className="rounded-2xl border border-[#6B587C]/50 bg-[#362F3D] p-4 text-xs leading-relaxed text-[#C5BCD0] shadow-xs">
                {walletNotice}
              </div>
            )}

            {referralBanner && (
              <div className="flex items-center gap-2.5 rounded-2xl border border-[#F3BF4C]/40 bg-[#F3BF4C]/15 p-4 text-xs font-semibold text-[#F8F7FA] shadow-2xs">
                <Gift className="h-4 w-4 shrink-0 text-[#F3BF4C]" />
                <span>{referralBanner}</span>
              </div>
            )}

            {/* Bring a Friend Referral Card */}
            {referralEnabled && (
              <div className="rounded-3xl border border-[#6B587C]/50 bg-[#362F3D] p-5 shadow-xs">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#6B587C]/45 text-[#F3BF4C]">
                    <UserPlus className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-bold text-[#F8F7FA]">
                      Bring a friend
                    </h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#C5BCD0]">
                      Share your personal invite link. When a friend joins, you
                      both get +{referralBonusStamps} bonus stamp
                      {referralBonusStamps > 1 ? "s" : ""}.
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-2 rounded-2xl border border-[#6B587C]/45 bg-[#2C2830] px-3 py-2">
                  <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-[#C5BCD0]">
                    {personalReferralUrl}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyInvite()}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#6B587C] px-2.5 py-1 text-[11px] font-semibold text-[#F8F7FA] hover:bg-[#7A648D]"
                  >
                    {copiedInvite ? (
                      <Check className="h-3 w-3 text-[#F3BF4C]" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    {copiedInvite ? "Copied" : "Copy"}
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void handleShareInvite()}
                    className="btn-3d-gold inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-extrabold"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    Share your invite link
                  </button>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      `Join ${merchant.shop_name} on NextVisit and we both get +${referralBonusStamps} bonus stamp! ${personalReferralUrl}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#6B587C]/60 bg-[#2C2830] px-4 py-2.5 text-xs font-semibold text-[#F8F7FA] hover:bg-[#6B587C]"
                  >
                    WhatsApp invite
                  </a>
                </div>
              </div>
            )}
          </div>
        )}

        <p className="mt-8 text-center text-xs text-[#C5BCD0]">
          Powered by <span className="font-bold text-[#F3BF4C]">NextVisit</span>{" "}
          — Digital loyalty cards in two minutes
        </p>
      </div>
    </div>
  );
}
