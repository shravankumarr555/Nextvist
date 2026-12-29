"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CameraOff,
  Check,
  Gift,
  Loader2,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";
import type { CooldownCheckResult } from "@/lib/cooldown";
import type { StoreMemberRole } from "@/lib/multistore";
import type {
  CustomerPass,
  LoyaltyProgram,
  Merchant,
  WalletPassResult,
} from "@/types/loyalty";
import { getMemberCode } from "@/lib/colors";

interface LookupPayload {
  pass: CustomerPass;
  program: LoyaltyProgram;
  merchant: Merchant;
  wallet?: WalletPassResult;
  redeemedCount?: number;
  cooldown?: CooldownCheckResult;
  isManualOverride?: boolean;
  note?: string;
}

interface StaffScannerClientProps {
  initialQuery?: string;
  shopName: string | null;
  role?: StoreMemberRole;
  activeLocationId?: string | null;
}

const SCANNER_ELEMENT_ID = "nextvisit-qr-reader";

export function StaffScannerClient({
  initialQuery,
  shopName,
  role = "owner",
  activeLocationId = null,
}: StaffScannerClientProps) {
  const scannerRef = useRef<{
    stop: () => Promise<void>;
    clear: () => void;
  } | null>(null);

  const [manualQuery, setManualQuery] = useState(initialQuery ?? "");
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [isLoadingPass, setIsLoadingPass] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [cooldownWarning, setCooldownWarning] = useState<string | null>(null);

  const [activeRecord, setActiveRecord] = useState<LookupPayload | null>(null);

  const lookupPass = useCallback(async (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;

    setIsLoadingPass(true);
    setErrorMsg(null);
    setActionSuccess(null);
    setCooldownWarning(null);

    try {
      const res = await fetch(
        `/api/passes/lookup?q=${encodeURIComponent(trimmed)}`
      );
      const data = (await res.json()) as LookupPayload & { error?: string };

      if (!res.ok || !data.pass) {
        throw new Error(data.error || "Pass not found.");
      }

      setActiveRecord(data);
      if (data.cooldown?.active && data.cooldown.ownerWarning) {
        setCooldownWarning(data.cooldown.ownerWarning);
      }
    } catch (err) {
      setActiveRecord(null);
      setErrorMsg(
        err instanceof Error ? err.message : "Could not locate customer pass."
      );
    } finally {
      setIsLoadingPass(false);
    }
  }, []);

  const stopCamera = useCallback(async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    setIsCameraActive(false);

    if (instance) {
      try {
        await instance.stop();
        instance.clear();
      } catch {
        // Ignore stop errors if already stopped
      }
    }
  }, []);

  async function startCamera() {
    setCameraError(null);
    setErrorMsg(null);

    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const html5Qr = new Html5Qrcode(SCANNER_ELEMENT_ID);
      scannerRef.current = html5Qr;
      setIsCameraActive(true);

      await html5Qr.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 230, height: 230 } },
        (decodedText) => {
          setManualQuery(decodedText);
          void stopCamera();
          void lookupPass(decodedText);
        },
        () => {
          // Ignore per-frame decode misses
        }
      );
    } catch (err) {
      setIsCameraActive(false);
      scannerRef.current = null;
      setCameraError(
        err instanceof Error
          ? `Camera unavailable: ${err.message}. Use manual lookup below.`
          : "Camera unavailable. Use manual member code or phone lookup below."
      );
    }
  }

  useEffect(() => {
    let cancelled = false;

    if (initialQuery) {
      fetch(`/api/passes/lookup?q=${encodeURIComponent(initialQuery.trim())}`)
        .then(async (res) => {
          const data = (await res.json()) as LookupPayload & { error?: string };
          if (cancelled) return;
          if (!res.ok || !data.pass) {
            setErrorMsg(data.error || "Pass not found.");
            return;
          }
          setActiveRecord(data);
          if (data.cooldown?.active && data.cooldown.ownerWarning) {
            setCooldownWarning(data.cooldown.ownerWarning);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setErrorMsg("Could not locate customer pass.");
          }
        });
    }

    return () => {
      cancelled = true;
      void stopCamera();
    };
  }, [initialQuery, stopCamera]);

  async function handleManualSubmit(e: FormEvent) {
    e.preventDefault();
    await lookupPass(manualQuery);
  }

  async function handleAddStamp(overrideCooldown = false) {
    if (!activeRecord) return;
    setIsMutating(true);
    setErrorMsg(null);
    setActionSuccess(null);

    try {
      const res = await fetch("/api/passes/stamp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          passId: activeRecord.pass.id,
          source: "staff",
          overrideCooldown,
          ...(activeLocationId ? { locationId: activeLocationId } : {}),
        }),
      });

      const data = (await res.json()) as LookupPayload & {
        error?: string;
        code?: string;
      };

      if (res.status === 429 || data.code === "COOLDOWN_ACTIVE") {
        setCooldownWarning(
          data.error ||
            "Cooldown active: This customer stamped recently."
        );
        return;
      }

      if (!res.ok || !data.pass) {
        throw new Error(data.error || "Failed to add stamp.");
      }

      setCooldownWarning(null);
      setActiveRecord(data);
      setActionSuccess(
        `${data.isManualOverride ? "Manual override by owner: " : ""}+1 stamp added! ${
          data.pass.customer_name
        } now has ${data.pass.current_stamps}/${data.program.stamps_required}.${
          data.wallet?.isMock
            ? " (Mock wallet pass synced)"
            : data.wallet?.synced === false
            ? ` (Wallet sync pending: ${data.wallet.syncError ?? "check API key"})`
            : " (Wallet pass updated)"
        }`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to stamp pass.");
    } finally {
      setIsMutating(false);
    }
  }

  async function handleRedeemReward() {
    if (!activeRecord) return;
    setIsMutating(true);
    setErrorMsg(null);
    setActionSuccess(null);

    try {
      const res = await fetch("/api/passes/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          passId: activeRecord.pass.id,
          ...(activeLocationId ? { locationId: activeLocationId } : {}),
        }),
      });

      const data = (await res.json()) as LookupPayload & { error?: string };
      if (!res.ok || !data.pass) {
        throw new Error(data.error || "Failed to redeem reward.");
      }

      setActiveRecord(data);
      setActionSuccess(
        `Reward "${data.program.reward_title}" redeemed! Card reset to ${data.pass.current_stamps}/${data.program.stamps_required}.${
          data.wallet?.isMock
            ? " (Mock wallet pass synced)"
            : data.wallet?.synced === false
            ? ` (Wallet sync pending: ${data.wallet.syncError ?? "check API key"})`
            : " (Wallet pass updated)"
        }`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to redeem reward."
      );
    } finally {
      setIsMutating(false);
    }
  }

  const canRedeem = Boolean(
    activeRecord &&
      activeRecord.pass.current_stamps >= activeRecord.program.stamps_required
  );

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4B5563] hover:text-[#0F766E]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to dashboard
          </Link>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#111827]">
            NextVisit Scanner {shopName ? `· ${shopName}` : ""}
          </h1>
        </div>
      </div>

      {/* Camera QR Scanner Card */}
      <div className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold tracking-tight text-[#111827]">
              Scan customer QR code
            </h2>
            <p className="text-xs text-[#4B5563]">
              Point your phone camera at the customer&apos;s digital loyalty pass.
            </p>
          </div>

          {isCameraActive ? (
            <button
              type="button"
              onClick={() => void stopCamera()}
              className="inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#111827] hover:bg-[#F8F9FA]"
            >
              <CameraOff className="h-4 w-4" />
              Stop camera
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void startCamera()}
              className="inline-flex items-center gap-2 rounded-full bg-[#0F766E] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#115E59]"
            >
              <Camera className="h-4 w-4" />
              Start camera
            </button>
          )}
        </div>

        <div
          id={SCANNER_ELEMENT_ID}
          className={`mt-4 overflow-hidden rounded-2xl bg-[#111827] ${
            isCameraActive ? "min-h-[260px]" : "hidden"
          }`}
        />

        {cameraError && (
          <div className="mt-4 rounded-2xl border border-[#D97706]/25 bg-amber-50 px-4 py-3 text-xs text-[#D97706]">
            {cameraError}
          </div>
        )}

        {/* Manual Member Code / Phone Fallback */}
        <form onSubmit={handleManualSubmit} className="mt-5 flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4B5563]" />
            <input
              type="text"
              value={manualQuery}
              onChange={(e) => setManualQuery(e.target.value)}
              placeholder="Enter Member Code (e.g. Q7K2ZD), Phone, or Pass ID..."
              className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] py-3 pl-10 pr-4 text-sm text-[#111827] outline-none focus:border-[#0F766E] focus:bg-[#FFFFFF] focus:ring-2 focus:ring-[#0F766E]/15"
            />
          </div>
          <button
            type="submit"
            disabled={isLoadingPass}
            className="inline-flex items-center justify-center rounded-2xl bg-[#0F766E] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#115E59] disabled:opacity-60"
          >
            {isLoadingPass ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              "Find"
            )}
          </button>
        </form>
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-[#DC2626]/20 bg-red-50 px-4 py-3 text-sm text-[#DC2626]">
          {errorMsg}
        </div>
      )}

      {actionSuccess && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#059669]/20 bg-emerald-50 px-4 py-3 text-sm font-medium text-[#059669]">
          <Sparkles className="h-4 w-4 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Active Scanned Pass Terminal */}
      {activeRecord && (
        <div className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold tracking-tight text-[#111827]">
                  {activeRecord.pass.customer_name}
                </h2>
                <span className="rounded-lg bg-[#F0FDFA] px-2 py-0.5 font-mono text-xs font-semibold text-[#0F766E]">
                  {getMemberCode(activeRecord.pass.id)}
                </span>
              </div>
              <p className="mt-1 text-sm text-[#4B5563]">
                {activeRecord.pass.customer_phone} · Reward:{" "}
                <span className="font-semibold text-[#111827]">
                  {activeRecord.program.reward_title}
                </span>
                {(activeRecord.redeemedCount ?? 0) > 0 && (
                  <span className="ml-2 inline-flex rounded-full bg-[#0F766E] px-2 py-0.5 text-[11px] font-semibold text-white">
                    {activeRecord.redeemedCount} redeemed (
                    {(activeRecord.redeemedCount ?? 0) *
                      activeRecord.program.stamps_required}{" "}
                    stamps)
                  </span>
                )}
              </p>
            </div>

            <div className="text-right">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#4B5563]">
                Current stamps
              </p>
              <p className="font-mono text-3xl font-bold text-[#111827]">
                {activeRecord.pass.current_stamps} /{" "}
                {activeRecord.program.stamps_required}
              </p>
            </div>
          </div>

          {/* Visual Stamp Circles */}
          <div className="mt-5 flex flex-wrap gap-2.5 rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] p-4">
            {Array.from({
              length: activeRecord.program.stamps_required,
            }).map((_, idx) => {
              const filled = idx < activeRecord.pass.current_stamps;
              return (
                <div
                  key={idx}
                  className={`flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold transition-all ${
                    filled
                      ? "bg-[#0F766E] text-white shadow-xs"
                      : "border border-dashed border-[#E5E7EB] bg-[#FFFFFF] text-[#4B5563]"
                  }`}
                >
                  {filled ? <Check className="h-4 w-4 stroke-[2.75]" /> : idx + 1}
                </div>
              );
            })}
          </div>

          {cooldownWarning && (
            <div className="mt-5 rounded-2xl border border-[#D97706]/30 bg-amber-50 p-4">
              <div className="flex items-start gap-2.5 text-sm font-semibold text-[#111827]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
                <span>{cooldownWarning}</span>
              </div>
              {role !== "staff" ? (
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() => void handleAddStamp(true)}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#D97706] px-5 py-2.5 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-amber-700 disabled:opacity-60 sm:w-auto"
                >
                  {isMutating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Stamp Anyway (Owner Override)
                </button>
              ) : (
                <p className="mt-2 text-xs font-semibold text-[#D97706]">
                  Staff accounts cannot override cooldowns. Ask a Manager or
                  Owner.
                </p>
              )}
            </div>
          )}

          {/* Touch-Friendly Action Buttons */}
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              disabled={isMutating}
              onClick={() => void handleAddStamp(false)}
              className="inline-flex min-h-[60px] items-center justify-center gap-2 rounded-2xl bg-[#0F766E] px-6 py-4 text-base font-bold text-white shadow-sm transition-all hover:bg-[#115E59] active:scale-[0.98] disabled:opacity-60"
            >
              {isMutating ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <>
                  <Plus className="h-5 w-5" />
                  +1 Stamp
                </>
              )}
            </button>

            <button
              type="button"
              disabled={isMutating || !canRedeem}
              onClick={() => void handleRedeemReward()}
              className={`inline-flex min-h-[60px] items-center justify-center gap-2 rounded-2xl px-6 py-4 text-base font-bold transition-all active:scale-[0.98] ${
                canRedeem
                  ? "bg-[#059669] text-white shadow-sm hover:bg-emerald-700"
                  : "cursor-not-allowed border border-[#E5E7EB] bg-[#F8F9FA] text-[#9CA3AF]"
              }`}
            >
              <Gift className="h-5 w-5" />
              Redeem Reward
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
