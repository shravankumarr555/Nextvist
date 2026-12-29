"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Delete,
  ExternalLink,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Stamp,
  Star,
  Tablet,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import type { CustomerPass, LoyaltyProgram, Merchant } from "@/types/loyalty";
import { getContrastTextColor, normalizeHex } from "@/lib/colors";
import {
  COOLDOWN_PRESETS,
  COOLDOWN_UNITS,
  formatCooldownSummary,
  normalizeCooldownUnit,
  normalizeCooldownValue,
  type CooldownUnit,
} from "@/lib/cooldown";
import { resolveReviewAndLocationInput } from "@/lib/reviews";

interface KioskClientProps {
  merchant: Merchant;
  program: LoyaltyProgram;
  programs: LoyaltyProgram[];
  initialPin: string;
  initialPinConfigured: boolean;
  initialCooldownValue: number;
  initialCooldownUnit: CooldownUnit;
  initialAutoLaunch?: boolean;
  userEmail: string;
  lanOrigin: string | null;
  googleReviewUrl?: string;
  shopLocationQuery?: string;
  askAfterEnabled?: boolean;
  askAfterVisit?: number;
  locationId?: string | null;
  storeCode?: string | null;
  locationName?: string | null;
}

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

const KIOSK_QR_ELEMENT_ID = "nextvisit-kiosk-qr-reader";
const ROTATION_SECONDS = 45;

function playGentleChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [587.33, 880]; // D5 -> A5
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.3);
    });
  } catch {
    // Ignore audio errors if blocked by browser autoplay policy
  }
}

export function KioskClient({
  merchant,
  program,
  programs,
  initialPin,
  initialPinConfigured,
  initialCooldownValue,
  initialCooldownUnit,
  initialAutoLaunch = false,
  userEmail,
  lanOrigin,
  googleReviewUrl = "",
  shopLocationQuery = "",
  askAfterEnabled = true,
  askAfterVisit = 2,
  locationId = null,
  storeCode = null,
  locationName = null,
}: KioskClientProps) {
  const router = useRouter();
  const scannerRef = useRef<{
    stop: () => Promise<void>;
    clear: () => void;
  } | null>(null);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);

  // Onboarding / Settings state
  const [pinConfigured, setPinConfigured] = useState(initialPinConfigured);
  const [configuredPin, setConfiguredPin] = useState(initialPin);
  const [draftPin, setDraftPin] = useState(initialPin);
  const [showPinResetForm, setShowPinResetForm] = useState(!initialPinConfigured);
  const [selectedProgramId, setSelectedProgramId] = useState(program.id);
  const [cooldownValue, setCooldownValue] = useState<number>(
    normalizeCooldownValue(initialCooldownValue, 30)
  );
  const [cooldownUnit, setCooldownUnit] = useState<CooldownUnit>(
    normalizeCooldownUnit(initialCooldownUnit, "minutes")
  );
  const [isSavingSetup, setIsSavingSetup] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [setupNotice, setSetupNotice] = useState<string | null>(null);
  const [copiedKioskUrl, setCopiedKioskUrl] = useState(false);

  // Live Kiosk Mode state (never auto-launch without a configured PIN)
  const [isKioskLaunched, setIsKioskLaunched] = useState(
    Boolean(initialAutoLaunch && initialPinConfigured)
  );
  const [mode, setMode] = useState<"idle" | "checkin" | "success" | "cooldown">(
    "idle"
  );
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cooldownMsg, setCooldownMsg] = useState<string | null>(null);
  const [cooldownPassId, setCooldownPassId] = useState<string | null>(null);
  const [stampedPass, setStampedPass] = useState<CustomerPass | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [wakeLockActive, setWakeLockActive] = useState(false);

  // Optional Owner PIN Override Modal (triggered only from cooldown screen with 4-digit PIN)
  const [showOverridePinModal, setShowOverridePinModal] = useState(false);
  const [overridePinEntry, setOverridePinEntry] = useState("");
  const [overridePinError, setOverridePinError] = useState<string | null>(null);
  const [isSubmittingOverride, setIsSubmittingOverride] = useState(false);

  // Rotating QR state (Option A)
  const [rotatingToken, setRotatingToken] = useState<string>("");
  const [secondsToRefresh, setSecondsToRefresh] = useState(ROTATION_SECONDS);
  const [tokenFetchError, setTokenFetchError] = useState(false);

  // Exit PIN Modal + Owner Password Reset
  const [showExitModal, setShowExitModal] = useState(false);
  const [exitView, setExitView] = useState<"pin" | "forgot">("pin");
  const [pinEntry, setPinEntry] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);
  const [ownerPassword, setOwnerPassword] = useState("");
  const [verifyingOwner, setVerifyingOwner] = useState(false);
  const [ownerError, setOwnerError] = useState<string | null>(null);

  const isBrowserOnline = useSyncExternalStore(
    (callback) => {
      window.addEventListener("online", callback);
      window.addEventListener("offline", callback);
      return () => {
        window.removeEventListener("online", callback);
        window.removeEventListener("offline", callback);
      };
    },
    () => navigator.onLine,
    () => true
  );

  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => ""
  );

  const activeProgram =
    programs.find((p) => p.id === selectedProgramId) ?? program;

  const isLocal = origin.includes("localhost") || origin.includes("127.0.0.1");
  const baseUrl = (isLocal && lanOrigin ? lanOrigin : origin).replace(/\/+$/, "");
  const kioskLaunchUrl = `${baseUrl}/dashboard/kiosk?launch=1&programId=${encodeURIComponent(
    activeProgram.id
  )}`;
  const rotatingStampUrl = rotatingToken
    ? `${baseUrl}/kiosk/stamp?token=${encodeURIComponent(rotatingToken)}`
    : `${baseUrl}/join/${activeProgram.id}`;

  const resolvedGoogleReviewUrl = resolveReviewAndLocationInput(
    googleReviewUrl || shopLocationQuery || "",
    shopLocationQuery || ""
  ).googleReviewUrl;
  const reviewUrl = `${baseUrl}/review/${activeProgram.id}`;

  const bg = normalizeHex(merchant.brand_color);
  const fg = getContrastTextColor(bg);

  const isOffline = !isBrowserOnline || tokenFetchError;

  const stopCamera = useCallback(async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    setIsCameraActive(false);
    if (instance) {
      try {
        await instance.stop();
        instance.clear();
      } catch {
        // Ignore stop errors
      }
    }
  }, []);

  // Release camera on unmount
  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, [stopCamera]);

  // Keep tablet screen awake using Screen Wake Lock API while Kiosk Mode is active
  useEffect(() => {
    if (!isKioskLaunched) return;

    let released = false;
    async function acquireWakeLock() {
      try {
        const nav = navigator as Navigator & {
          wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinelLike> };
        };
        if (!nav.wakeLock) return;
        const sentinel = await nav.wakeLock.request("screen");
        if (released) {
          void sentinel.release();
          return;
        }
        wakeLockRef.current = sentinel;
        setWakeLockActive(true);
      } catch {
        setWakeLockActive(false);
      }
    }

    void acquireWakeLock();

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void acquireWakeLock();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      released = true;
      document.removeEventListener("visibilitychange", handleVisibility);
      setWakeLockActive(false);
      const current = wakeLockRef.current;
      wakeLockRef.current = null;
      if (current) {
        void current.release().catch(() => {});
      }
    };
  }, [isKioskLaunched]);

  // Rotating QR Code token fetcher (Option A)
  const fetchRotatingToken = useCallback(async () => {
    try {
      const qs = new URLSearchParams({ programId: activeProgram.id });
      if (locationId) qs.set("locationId", locationId);
      if (storeCode) qs.set("storeCode", storeCode);
      const res = await fetch(`/api/kiosk/token?${qs.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error("Token refresh failed");
      }
      const data = (await res.json()) as {
        token: string;
        refreshIntervalSeconds?: number;
      };
      setRotatingToken(data.token);
      setSecondsToRefresh(data.refreshIntervalSeconds ?? ROTATION_SECONDS);
      setTokenFetchError(false);
    } catch {
      setTokenFetchError(true);
    }
  }, [activeProgram.id, locationId, storeCode]);

  useEffect(() => {
    if (!isKioskLaunched) return;

    const initialTimer = setTimeout(() => {
      void fetchRotatingToken();
    }, 0);

    const countdownInterval = setInterval(() => {
      setSecondsToRefresh((prev) => {
        if (prev <= 1) {
          void fetchRotatingToken();
          return ROTATION_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);

    const handleOnline = () => {
      void fetchRotatingToken();
    };
    window.addEventListener("online", handleOnline);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(countdownInterval);
      window.removeEventListener("online", handleOnline);
    };
  }, [isKioskLaunched, fetchRotatingToken]);

  const showKioskReviewPrompt = Boolean(
    stampedPass &&
      (stampedPass.current_stamps >= activeProgram.stamps_required ||
        (askAfterEnabled && stampedPass.current_stamps === askAfterVisit))
  );

  // Auto-reset confirmation & cooldown screens back to idle
  useEffect(() => {
    if (mode !== "success" && mode !== "cooldown") return;
    if (showOverridePinModal) return;

    const delayMs =
      mode === "cooldown" ? 3800 : showKioskReviewPrompt ? 7500 : 3500;

    const timer = setTimeout(() => {
      setMode("idle");
      setStampedPass(null);
      setCooldownMsg(null);
      setCooldownPassId(null);
      setQuery("");
      setErrorMsg(null);
    }, delayMs);

    return () => clearTimeout(timer);
  }, [mode, showKioskReviewPrompt, showOverridePinModal]);

  async function saveSetup(launchAfterSave: boolean) {
    setSetupError(null);
    setSetupNotice(null);

    const cleanPin = draftPin.replace(/\D/g, "").slice(0, 4);
    if (!pinConfigured && cleanPin.length !== 4) {
      setSetupError("Create a 4-digit numeric Kiosk PIN before launching.");
      return;
    }
    if (showPinResetForm && cleanPin.length > 0 && cleanPin.length !== 4) {
      setSetupError("Kiosk PIN must be exactly 4 digits.");
      return;
    }

    const cleanCooldownValue = normalizeCooldownValue(cooldownValue, 30);

    setIsSavingSetup(true);
    try {
      const payload: Record<string, unknown> = {
        cooldownValue: cleanCooldownValue,
        cooldownUnit,
        kioskProgramId: activeProgram.id,
      };
      if (cleanPin.length === 4) {
        payload.kioskPin = cleanPin;
      }

      const res = await fetch("/api/merchants/metadata", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Could not save Counter Tablet settings.");
      }

      if (cleanPin.length === 4) {
        setConfiguredPin(cleanPin);
        setPinConfigured(true);
        setShowPinResetForm(false);
      }

      setSetupNotice("Counter Tablet settings saved.");
      if (launchAfterSave) {
        setIsKioskLaunched(true);
      }
      router.refresh();
    } catch (err) {
      setSetupError(
        err instanceof Error ? err.message : "Failed to save settings."
      );
    } finally {
      setIsSavingSetup(false);
    }
  }

  async function handleCopyKioskUrl() {
    try {
      await navigator.clipboard.writeText(kioskLaunchUrl);
      setCopiedKioskUrl(true);
      setTimeout(() => setCopiedKioskUrl(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  }

  const executeStamp = useCallback(
    async (lookupValue: string) => {
      const trimmed = lookupValue.trim();
      if (!trimmed) return;
      if (!navigator.onLine) {
        setErrorMsg("You appear to be offline — reconnecting to Wi-Fi...");
        return;
      }

      setIsLoading(true);
      setErrorMsg(null);
      setCooldownMsg(null);

      try {
        const lookupRes = await fetch(
          `/api/passes/lookup?q=${encodeURIComponent(trimmed)}`
        );
        const lookupData = (await lookupRes.json()) as {
          pass?: CustomerPass;
          error?: string;
        };
        if (!lookupRes.ok || !lookupData.pass) {
          throw new Error(
            lookupData.error ||
              "No pass matched that phone number or code. Scan the QR code on the left to join!"
          );
        }

        const stampRes = await fetch("/api/passes/stamp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            passId: lookupData.pass.id,
            source: "kiosk",
            programId: activeProgram.id,
            ...(locationId ? { locationId } : {}),
            ...(storeCode ? { storeCode } : {}),
          }),
        });
        const stampData = (await stampRes.json()) as {
          pass?: CustomerPass;
          error?: string;
          code?: string;
        };

        if (stampRes.status === 429 || stampData.code === "COOLDOWN_ACTIVE") {
          setCooldownMsg(
            stampData.error ||
              "Already stamped recently — please wait before stamping again."
          );
          setCooldownPassId(lookupData.pass.id);
          setMode("cooldown");
          setQuery("");
          return;
        }

        if (!stampRes.ok || !stampData.pass) {
          throw new Error(stampData.error || "Could not add stamp.");
        }

        setStampedPass(stampData.pass);
        setMode("success");
        setQuery("");
        if (soundEnabled) {
          playGentleChime();
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Connection issue — please check Wi-Fi and try again."
        );
      } finally {
        setIsLoading(false);
      }
    },
    [activeProgram.id, locationId, soundEnabled, storeCode]
  );

  async function startCamera() {
    setCameraError(null);
    setErrorMsg(null);

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraError(
        "No camera detected on this browser. Customers can scan the Rotating QR on the left or enter their phone number below."
      );
      return;
    }

    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const html5Qr = new Html5Qrcode(KIOSK_QR_ELEMENT_ID);
      scannerRef.current = html5Qr;
      setIsCameraActive(true);

      await html5Qr.start(
        { facingMode: "user" },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          void stopCamera();
          void executeStamp(decodedText);
        },
        () => {}
      );
    } catch (err) {
      setIsCameraActive(false);
      scannerRef.current = null;
      setCameraError(
        err instanceof Error
          ? `Camera unavailable (${err.message}). Scan the Rotating QR on the left or enter phone number below.`
          : "Camera unavailable. Enter phone number below."
      );
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    void executeStamp(query);
  }

  function handlePinDigit(digit: string) {
    setPinError(null);
    const next = (pinEntry + digit).slice(0, 4);
    setPinEntry(next);
    if (next.length === 4) {
      if (configuredPin && next === configuredPin) {
        void stopCamera();
        setShowExitModal(false);
        setIsKioskLaunched(false);
        router.push("/dashboard");
      } else {
        setPinError("Incorrect 4-digit shop PIN. Kiosk stays locked.");
        setTimeout(() => setPinEntry(""), 350);
      }
    }
  }

  async function handleOverridePinDigit(digit: string) {
    if (!cooldownPassId || isSubmittingOverride) return;
    setOverridePinError(null);
    const next = (overridePinEntry + digit).slice(0, 4);
    setOverridePinEntry(next);

    if (next.length === 4) {
      setIsSubmittingOverride(true);
      try {
        const res = await fetch("/api/passes/stamp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            passId: cooldownPassId,
            source: "kiosk",
            programId: activeProgram.id,
            ...(locationId ? { locationId } : {}),
            ...(storeCode ? { storeCode } : {}),
            overrideCooldown: true,
            kioskPin: next,
          }),
        });
        const data = (await res.json()) as {
          pass?: CustomerPass;
          error?: string;
        };
        if (!res.ok || !data.pass) {
          setOverridePinError(
            data.error || "Incorrect 4-digit shop PIN."
          );
          setTimeout(() => setOverridePinEntry(""), 300);
          return;
        }

        setShowOverridePinModal(false);
        setOverridePinEntry("");
        setCooldownPassId(null);
        setCooldownMsg(null);
        setStampedPass(data.pass);
        setMode("success");
        if (soundEnabled) {
          playGentleChime();
        }
      } catch {
        setOverridePinError("Network error — could not verify PIN.");
        setTimeout(() => setOverridePinEntry(""), 300);
      } finally {
        setIsSubmittingOverride(false);
      }
    }
  }

  async function handleVerifyOwnerReset(e: FormEvent) {
    e.preventDefault();
    setOwnerError(null);
    setVerifyingOwner(true);
    try {
      const res = await fetch("/api/kiosk/verify-owner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: ownerPassword }),
      });
      const data = (await res.json()) as {
        error?: string;
        redirectTo?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Incorrect account password.");
      }
      void stopCamera();
      setShowExitModal(false);
      setIsKioskLaunched(false);
      router.push(data.redirectTo || "/dashboard/shop?resetPin=1");
    } catch (err) {
      setOwnerError(
        err instanceof Error ? err.message : "Could not verify password."
      );
    } finally {
      setVerifyingOwner(false);
    }
  }

  const initials =
    merchant.shop_name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("") || "NV";

  // 1. MERCHANT ONBOARDING & COUNTER TABLET SETUP CONSOLE
  if (!isKioskLaunched) {
    return (
      <div className="space-y-5">
        <div className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-6 text-[#111827] shadow-sm sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F0FDFA] text-[#0F766E] shadow-xs">
                <Tablet className="h-6 w-6" />
              </span>
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0F766E]/20 bg-[#F0FDFA] px-3 py-0.5 text-[11px] font-bold text-[#0F766E]">
                  {pinConfigured ? (
                    <>
                      <ShieldCheck className="h-3.5 w-3.5 text-[#0F766E]" />
                      Counter Tablet Ready
                    </>
                  ) : (
                    <>
                      <KeyRound className="h-3.5 w-3.5 text-[#0F766E]" />
                      First-Time Setup
                    </>
                  )}
                </span>
                <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#111827]">
                  {pinConfigured
                    ? "Counter Tablet (Kiosk Mode)"
                    : "Set Up Counter Tablet"}
                </h1>
                <p className="mt-1 text-sm text-[#4B5563]">
                  {pinConfigured
                    ? "Run a full-screen self-serve stamp display at checkout with rotating anti-fraud QR codes and PIN-protected exit."
                    : "Create your 4-digit shop PIN first so customers cannot exit Counter Tablet mode without your permission."}
                </p>
              </div>
            </div>
          </div>

          {setupError && (
            <div className="mt-5 rounded-2xl border border-[#DC2626]/20 bg-red-50 px-4 py-3 text-xs font-semibold text-[#DC2626]">
              {setupError}
            </div>
          )}

          {setupNotice && (
            <div className="mt-5 rounded-2xl border border-[#059669]/20 bg-emerald-50 px-4 py-3 text-xs font-semibold text-[#059669]">
              {setupNotice}
            </div>
          )}

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            {/* Step A: 4-Digit Kiosk PIN */}
            <div className="rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] p-5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                  4-Digit Kiosk Exit PIN
                </label>
                {pinConfigured && !showPinResetForm && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftPin("");
                      setShowPinResetForm(true);
                    }}
                    className="text-xs font-bold text-[#0F766E] underline hover:text-[#115E59]"
                  >
                    Reset / Change PIN
                  </button>
                )}
              </div>

              {pinConfigured && !showPinResetForm ? (
                <div className="mt-3 flex items-center gap-2.5 rounded-xl border border-[#0F766E]/20 bg-[#F0FDFA] px-3.5 py-3 text-xs font-semibold text-[#111827]">
                  <ShieldCheck className="h-4 w-4 text-[#0F766E]" />
                  <span>4-digit PIN configured (required to exit Kiosk)</span>
                </div>
              ) : (
                <div className="mt-3">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={draftPin}
                    onChange={(e) =>
                      setDraftPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                    }
                    placeholder="Enter 4 digits (e.g. 4820)"
                    className="w-full rounded-xl border border-[#E5E7EB] bg-[#FFFFFF] px-4 py-3 font-mono text-lg font-bold tracking-[0.35em] text-[#111827] placeholder:text-[#9CA3AF] outline-none focus:border-[#0F766E]"
                  />
                  <p className="mt-1.5 text-[11px] text-[#4B5563]">
                    Stored securely in your merchant account. Keep it private
                    from customers.
                  </p>
                </div>
              )}
            </div>

            {/* Step B: Flexible Cooldown Between Scans */}
            <div className="rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] p-5">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                  Cooldown Between Scans
                </label>
                <span className="rounded-full bg-[#F0FDFA] px-2.5 py-0.5 text-[11px] font-bold text-[#0F766E]">
                  {formatCooldownSummary(cooldownValue, cooldownUnit)}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-5 gap-2">
                <input
                  type="number"
                  min={0}
                  max={3650}
                  step={1}
                  value={cooldownValue}
                  onChange={(e) =>
                    setCooldownValue(
                      normalizeCooldownValue(e.target.value || 0, 0)
                    )
                  }
                  aria-label="Cooldown numeric value"
                  className="col-span-2 rounded-xl border border-[#E5E7EB] bg-[#FFFFFF] px-3.5 py-2.5 font-mono text-base font-bold text-[#111827] outline-none focus:border-[#0F766E]"
                />
                <select
                  value={cooldownUnit}
                  onChange={(e) =>
                    setCooldownUnit(
                      normalizeCooldownUnit(e.target.value, "minutes")
                    )
                  }
                  aria-label="Cooldown time unit"
                  className="col-span-3 rounded-xl border border-[#E5E7EB] bg-[#FFFFFF] px-3 py-2.5 text-sm font-bold text-[#111827] outline-none focus:border-[#0F766E]"
                >
                  {COOLDOWN_UNITS.map((u) => (
                    <option key={u.value} value={u.value}>
                      {u.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {COOLDOWN_PRESETS.map((preset) => {
                  const active =
                    cooldownValue === preset.value &&
                    cooldownUnit === preset.unit;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setCooldownValue(preset.value);
                        setCooldownUnit(preset.unit);
                      }}
                      className={`rounded-full border px-3 py-1 text-[11px] font-bold transition-colors ${
                        active
                          ? "border-[#0F766E] bg-[#0F766E] text-white"
                          : "border-[#E5E7EB] bg-[#FFFFFF] text-[#4B5563] hover:bg-[#F0FDFA] hover:text-[#0F766E]"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <p className="mt-2.5 text-[11px] text-[#4B5563]">
                {cooldownValue === 0
                  ? "Cooldown disabled — customers can scan unlimited times."
                  : `Same customer must wait ${formatCooldownSummary(
                      cooldownValue,
                      cooldownUnit
                    )} between self-stamps.`}
              </p>
            </div>
          </div>

          {/* Step C: Card Selector (if multiple active cards) */}
          {programs.length > 1 && (
            <div className="mt-5 rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] p-5">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                Which loyalty card should this tablet stamp?
              </label>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {programs.map((card) => {
                  const selected = card.id === activeProgram.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => setSelectedProgramId(card.id)}
                      className={`rounded-2xl border p-3.5 text-left transition-all ${
                        selected
                          ? "border-[#0F766E] bg-[#F0FDFA] text-[#111827] shadow-xs"
                          : "border-[#E5E7EB] bg-[#FFFFFF] text-[#111827] hover:border-[#0F766E]/40"
                      }`}
                    >
                      <p className="text-sm font-bold">{card.reward_title}</p>
                      <p className="mt-0.5 text-xs text-[#4B5563]">
                        {card.stamps_required} stamps required
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Copyable Kiosk URL for spare tablet/phone */}
          <div className="mt-5 rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                Counter Tablet Direct URL (open on a spare phone or iPad)
              </span>
              <button
                type="button"
                onClick={() => void handleCopyKioskUrl()}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#FFFFFF] px-3 py-1 text-xs font-bold text-[#111827] hover:bg-[#F0FDFA] hover:text-[#0F766E]"
              >
                {copiedKioskUrl ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#059669]" />
                    Copied URL
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Kiosk URL
                  </>
                )}
              </button>
            </div>
            <p className="mt-2 break-all rounded-xl border border-[#E5E7EB] bg-[#FFFFFF] px-3 py-2 font-mono text-xs text-[#111827]">
              {kioskLaunchUrl}
            </p>
          </div>

          {/* Save & Launch CTA */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              disabled={isSavingSetup}
              onClick={() => void saveSetup(false)}
              className="inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-[#FFFFFF] px-5 py-3 text-xs font-bold text-[#111827] hover:bg-[#F0FDFA] hover:text-[#0F766E] disabled:opacity-60"
            >
              {isSavingSetup ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4 text-[#0F766E]" />
              )}
              Save Settings
            </button>

            <button
              type="button"
              disabled={isSavingSetup}
              onClick={() => void saveSetup(true)}
              className="btn-3d-gold inline-flex flex-1 items-center justify-center gap-2 rounded-full px-6 py-4 text-sm font-extrabold active:scale-[0.99] disabled:opacity-60 sm:flex-none"
            >
              {isSavingSetup ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Tablet className="h-4 w-4" />
              )}
              {pinConfigured
                ? "Launch Counter Tablet"
                : "Save PIN & Launch Counter Tablet"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. LIVE CUSTOMER-FACING FULL-SCREEN KIOSK MODE
  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-[#F8F9FA] text-[#111827]">
      {/* Offline / Network Drop Banner */}
      {isOffline && (
        <div className="flex items-center justify-center gap-2 bg-[#D97706] px-4 py-2 text-xs font-extrabold text-white shadow-xs">
          <WifiOff className="h-4 w-4 animate-pulse" />
          <span>Reconnecting to Wi-Fi...</span>
        </div>
      )}

      {/* Minimal Distraction-Free Light Kiosk Header */}
      <header className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#FFFFFF] px-5 py-3.5 text-[#111827] sm:px-8">
        <div className="flex items-center gap-3">
          {merchant.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={merchant.logo_url}
              alt={merchant.shop_name}
              className="h-9 w-9 rounded-full object-cover ring-2 ring-[#E5E7EB]"
            />
          ) : (
            <span
              className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-extrabold ring-2 ring-[#E5E7EB]"
              style={{ backgroundColor: bg, color: fg }}
            >
              {initials}
            </span>
          )}
          <div>
            <div className="flex items-center gap-2">
              <p className="text-base font-bold tracking-tight text-[#111827]">
                {merchant.shop_name}
              </p>
              {storeCode && (
                <span className="rounded-full bg-[#0F766E] px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-white">
                  {locationName ? `${locationName} · ${storeCode}` : storeCode}
                </span>
              )}
            </div>
            <p className="text-[11px] font-medium text-[#4B5563]">
              {activeProgram.stamps_required} stamps →{" "}
              {activeProgram.reward_title}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {wakeLockActive && (
            <span className="hidden items-center gap-1 rounded-full border border-[#E5E7EB] bg-[#F8F9FA] px-2.5 py-1 text-[11px] font-semibold text-[#111827] sm:inline-flex">
              <Wifi className="h-3 w-3 text-[#0F766E]" />
              Screen Awake
            </span>
          )}

          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            aria-label={soundEnabled ? "Mute chime" : "Enable chime"}
            title={soundEnabled ? "Sound chime on" : "Sound chime muted"}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E7EB] bg-[#FFFFFF] text-[#111827] hover:bg-[#F0FDFA]"
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-[#0F766E]" />
            ) : (
              <VolumeX className="h-4 w-4 text-[#4B5563]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setPinEntry("");
              setPinError(null);
              setOwnerError(null);
              setExitView("pin");
              setShowExitModal(true);
            }}
            aria-label="Exit Kiosk Mode"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#FFFFFF] px-3.5 py-2 text-xs font-bold text-[#111827] transition-colors hover:bg-[#F0FDFA] hover:text-[#0F766E]"
          >
            <Lock className="h-3.5 w-3.5 text-[#0F766E]" />
            Exit
          </button>
        </div>
      </header>

      {/* Main Split Display */}
      <main className="mx-auto grid w-full max-w-5xl flex-1 items-stretch gap-6 p-5 sm:p-8 lg:grid-cols-12">
        {/* Option A — Rotating Anti-Fraud QR Code */}
        <section className="flex flex-col items-center justify-center rounded-3xl border border-[#0F766E]/25 bg-gradient-to-br from-[#0F766E] to-[#115E59] p-7 text-center text-white shadow-xl lg:col-span-5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
            <Sparkles className="h-3.5 w-3.5" />
            Scan on Your Phone
          </span>

          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Scan to collect +1 stamp
          </h1>
          <p className="mt-1.5 text-sm text-white/80">
            New &amp; returning customers · No app download
          </p>

          <div className="mt-6 inline-block rounded-3xl bg-[#FFFFFF] p-5 text-[#111827] shadow-2xl">
            <QRCodeSVG value={rotatingStampUrl} size={200} bgColor="#FFFFFF" fgColor="#111827" />

            {/* Live Rotation Countdown */}
            <div className="mt-3">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5E7EB]">
                <div
                  className="h-full rounded-full bg-[#0F766E] transition-all duration-1000"
                  style={{
                    width: `${Math.max(
                      5,
                      Math.round((secondsToRefresh / ROTATION_SECONDS) * 100)
                    )}%`,
                  }}
                />
              </div>
              <p className="mt-1.5 flex items-center justify-center gap-1 text-[11px] font-semibold text-[#4B5563]">
                <RefreshCw className="h-3 w-3 text-[#0F766E]" />
                {rotatingToken
                  ? `Live QR refreshes in ${secondsToRefresh}s`
                  : "Generating live counter QR..."}
              </p>
            </div>
          </div>
        </section>

        {/* Option B — Tablet Camera Scanner & Phone/Code Check-In */}
        <section className="flex flex-col justify-center rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-6 shadow-sm sm:p-10 lg:col-span-7">
          {mode === "idle" && (
            <div className="mx-auto flex w-full max-w-md flex-col items-center text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-3xl bg-[#F0FDFA] text-[#0F766E]">
                <Stamp className="h-7 w-7" />
              </span>
              <h2 className="mt-5 text-2xl font-extrabold tracking-tight text-[#111827] sm:text-3xl">
                Hold pass to camera or check in
              </h2>
              <p className="mt-2 text-sm text-[#4B5563]">
                Collect today&apos;s stamp toward{" "}
                <strong className="text-[#0F766E]">
                  {activeProgram.reward_title}
                </strong>
                .
              </p>

              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setCooldownMsg(null);
                  setMode("checkin");
                }}
                className="btn-3d-gold mt-8 flex w-full items-center justify-center gap-3 rounded-3xl px-8 py-6 text-xl font-extrabold"
              >
                <Plus className="h-6 w-6" />
                Tap to Stamp Your Card
              </button>

              <p className="mt-4 text-xs text-[#4B5563]">
                Scan Apple/Google Wallet QR with tablet camera or enter phone
                number
              </p>
            </div>
          )}

          {mode === "checkin" && (
            <div className="mx-auto w-full max-w-md space-y-5">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    void stopCamera();
                    setMode("idle");
                    setErrorMsg(null);
                    setCameraError(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4B5563] hover:text-[#111827]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>
                <span className="text-xs font-semibold text-[#0F766E]">
                  Counter Check-In
                </span>
              </div>

              <div>
                <h2 className="text-xl font-bold tracking-tight text-[#111827]">
                  Scan Wallet QR or enter phone
                </h2>
                <p className="mt-1 text-xs text-[#4B5563]">
                  Hold your Google Wallet or Apple Wallet QR up to the camera,
                  or type your phone number.
                </p>
              </div>

              {errorMsg && (
                <div className="rounded-2xl border border-[#DC2626]/20 bg-red-50 px-4 py-3 text-xs font-medium text-[#DC2626]">
                  {errorMsg}
                </div>
              )}

              {cameraError && (
                <div className="rounded-2xl border border-[#D97706]/25 bg-amber-50 px-4 py-3 text-xs text-[#D97706]">
                  {cameraError}
                </div>
              )}

              {/* Camera QR Reader Slot */}
              <div
                id={KIOSK_QR_ELEMENT_ID}
                className={`overflow-hidden rounded-2xl bg-[#111827] ${
                  isCameraActive ? "block min-h-[240px]" : "hidden"
                }`}
              />

              <form onSubmit={handleFormSubmit} className="space-y-3">
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Phone number or 6-character code"
                  className="w-full rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] px-4 py-4 text-base font-semibold text-[#111827] placeholder:text-[#9CA3AF] outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15"
                />

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <button
                    type="submit"
                    disabled={isLoading || !query.trim()}
                    className="btn-3d-gold inline-flex items-center justify-center gap-2 rounded-2xl px-5 py-4 text-base font-extrabold disabled:opacity-50"
                  >
                    {isLoading ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <Plus className="h-5 w-5" />
                    )}
                    Stamp Card
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      isCameraActive ? void stopCamera() : void startCamera()
                    }
                    className="inline-flex items-center justify-center gap-2 rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] px-5 py-4 text-sm font-semibold text-[#111827] hover:bg-[#F0FDFA] hover:text-[#0F766E]"
                  >
                    {isCameraActive ? (
                      <>
                        <CameraOff className="h-4 w-4 text-[#0F766E]" />
                        Stop Camera
                      </>
                    ) : (
                      <>
                        <Camera className="h-4 w-4 text-[#0F766E]" />
                        Scan Wallet QR
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          )}

          {mode === "cooldown" && (
            <div className="mx-auto flex w-full max-w-md flex-col items-center text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-amber-50 text-[#D97706]">
                <Clock className="h-8 w-8" />
              </span>
              <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-[#111827]">
                Already stamped recently
              </h2>
              <p className="mt-2 text-sm text-[#4B5563]">
                {cooldownMsg ||
                  "Already stamped recently — please wait before stamping again."}
              </p>
              <button
                type="button"
                onClick={() => {
                  setMode("idle");
                  setCooldownMsg(null);
                  setCooldownPassId(null);
                }}
                className="mt-6 rounded-full border border-[#E5E7EB] bg-[#F8F9FA] px-6 py-2.5 text-xs font-semibold text-[#111827] hover:bg-[#F0FDFA] hover:text-[#0F766E]"
              >
                Returning to counter screen...
              </button>

              {cooldownPassId && (
                <button
                  type="button"
                  onClick={() => {
                    setOverridePinEntry("");
                    setOverridePinError(null);
                    setShowOverridePinModal(true);
                  }}
                  className="mt-4 inline-flex items-center gap-1 text-[11px] font-semibold text-[#4B5563] hover:text-[#0F766E]"
                >
                  <Lock className="h-3 w-3" />
                  Owner PIN Override
                </button>
              )}
            </div>
          )}

          {mode === "success" && stampedPass && (
            <div className="mx-auto flex w-full max-w-md flex-col items-center text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F0FDFA] text-[#059669]">
                <CheckCircle2 className="h-9 w-9" />
              </span>
              <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-[#111827]">
                Stamp Collected! (+1)
              </h2>
              <p className="mt-1.5 text-sm text-[#4B5563]">
                {stampedPass.customer_name} now has{" "}
                <strong className="text-[#0F766E]">
                  {stampedPass.current_stamps} / {activeProgram.stamps_required}
                </strong>{" "}
                stamps toward {activeProgram.reward_title}.
              </p>

              {/* Visual Stamp Progress Pills */}
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {Array.from({ length: activeProgram.stamps_required }).map(
                  (_, i) => {
                    const filled = i < stampedPass.current_stamps;
                    return (
                      <span
                        key={i}
                        className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
                          filled
                            ? "bg-[#0F766E] text-white shadow-xs"
                            : "border border-[#E5E7EB] bg-[#F8F9FA] text-[#4B5563]"
                        }`}
                      >
                        {filled ? "✓" : i + 1}
                      </span>
                    );
                  }
                )}
              </div>

              {showKioskReviewPrompt && (
                <div className="mt-6 w-full rounded-2xl border border-[#0F766E]/20 bg-[#F0FDFA] p-4 text-left">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="flex items-center gap-1.5 text-sm font-extrabold text-[#111827]">
                        <Star className="h-4 w-4 fill-[#D97706] text-[#D97706]" />
                        {stampedPass.current_stamps >=
                        activeProgram.stamps_required
                          ? "Card Complete! Leave a Google Review"
                          : `Enjoyed visit #${stampedPass.current_stamps}?`}
                      </p>
                      <p className="mt-0.5 text-xs text-[#4B5563]">
                        Scan on your phone or tap below to rate your visit.
                      </p>
                      <a
                        href={resolvedGoogleReviewUrl || reviewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-3d-gold mt-3 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold"
                      >
                        Leave a Google Review
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                    <div className="shrink-0 rounded-xl border border-[#E5E7EB] bg-[#FFFFFF] p-2 shadow-2xs">
                      <QRCodeSVG
                        value={resolvedGoogleReviewUrl || reviewUrl}
                        size={68}
                        bgColor="#FFFFFF"
                        fgColor="#111827"
                      />
                    </div>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setMode("idle");
                  setStampedPass(null);
                }}
                className="mt-7 rounded-full border border-[#E5E7EB] bg-[#F8F9FA] px-6 py-2.5 text-xs font-semibold text-[#111827] hover:bg-[#F0FDFA] hover:text-[#0F766E]"
              >
                Done (auto-resets in {showKioskReviewPrompt ? "8s" : "3.5s"})
              </button>
            </div>
          )}
        </section>
      </main>

      {/* 4-Digit Shop PIN Modal to Exit Kiosk */}
      {showExitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xs rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-6 text-center text-[#111827] shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
                <Lock className="h-3.5 w-3.5" />
                Staff Exit Lock
              </span>
              <button
                type="button"
                onClick={() => setShowExitModal(false)}
                className="rounded-full p-1 text-[#4B5563] hover:bg-[#F8F9FA] hover:text-[#111827]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {exitView === "pin" ? (
              <>
                <h3 className="mt-2 text-lg font-bold text-[#111827]">
                  Enter 4-digit shop PIN
                </h3>

                {/* PIN Dots */}
                <div className="mt-4 flex justify-center gap-3">
                  {[0, 1, 2, 3].map((idx) => (
                    <span
                      key={idx}
                      className={`flex h-11 w-11 items-center justify-center rounded-2xl border text-lg font-bold ${
                        pinEntry.length > idx
                          ? "border-[#0F766E] bg-[#0F766E] text-white"
                          : "border-[#E5E7EB] bg-[#F8F9FA] text-[#4B5563]"
                      }`}
                    >
                      {pinEntry.length > idx ? "•" : ""}
                    </span>
                  ))}
                </div>

                {pinError && (
                  <p className="mt-2.5 text-xs font-semibold text-[#DC2626]">
                    {pinError}
                  </p>
                )}

                {/* Keypad */}
                <div className="mt-5 grid grid-cols-3 gap-2">
                  {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => handlePinDigit(d)}
                      className="rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] py-3 text-base font-bold text-[#111827] hover:bg-[#F0FDFA] hover:text-[#0F766E] active:scale-95"
                    >
                      {d}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setPinEntry("")}
                    className="rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] py-3 text-xs font-semibold text-[#4B5563] hover:bg-[#F8F9FA]"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePinDigit("0")}
                    className="rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] py-3 text-base font-bold text-[#111827] hover:bg-[#F0FDFA] hover:text-[#0F766E] active:scale-95"
                  >
                    0
                  </button>
                  <button
                    type="button"
                    aria-label="Backspace"
                    onClick={() => setPinEntry((p) => p.slice(0, -1))}
                    className="flex items-center justify-center rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] py-3 text-[#4B5563] hover:bg-[#F8F9FA]"
                  >
                    <Delete className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setOwnerPassword("");
                    setOwnerError(null);
                    setExitView("forgot");
                  }}
                  className="mt-4 text-xs font-semibold text-[#4B5563] underline hover:text-[#0F766E]"
                >
                  Forgot PIN? Reset in Dashboard
                </button>
              </>
            ) : (
              <form
                onSubmit={(e) => void handleVerifyOwnerReset(e)}
                className="mt-3 space-y-3 text-left"
              >
                <div className="text-center">
                  <h3 className="text-base font-bold text-[#111827]">
                    Confirm owner password
                  </h3>
                  <p className="mt-1 text-xs text-[#4B5563]">
                    Verify login for <strong>{userEmail || "your account"}</strong>{" "}
                    to unlock and reset your PIN in Shop Settings.
                  </p>
                </div>

                {ownerError && (
                  <p className="rounded-xl border border-[#DC2626]/20 bg-red-50 px-3 py-2 text-xs font-semibold text-[#DC2626]">
                    {ownerError}
                  </p>
                )}

                <input
                  type="password"
                  required
                  value={ownerPassword}
                  onChange={(e) => setOwnerPassword(e.target.value)}
                  placeholder="Account password"
                  className="w-full rounded-xl border border-[#E5E7EB] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#111827] placeholder:text-[#9CA3AF] outline-none focus:border-[#0F766E]"
                />

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setExitView("pin")}
                    className="rounded-full border border-[#E5E7EB] px-4 py-2 text-xs font-bold text-[#111827] hover:bg-[#F8F9FA]"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={verifyingOwner}
                    className="btn-3d-gold inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold disabled:opacity-60"
                  >
                    {verifyingOwner && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    Verify &amp; Reset PIN
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Owner PIN Override Modal (for stamping during cooldown directly on Kiosk) */}
      {showOverridePinModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xs rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-6 text-center text-[#111827] shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
                <Lock className="h-3.5 w-3.5" />
                Owner Override
              </span>
              <button
                type="button"
                onClick={() => setShowOverridePinModal(false)}
                className="rounded-full p-1 text-[#4B5563] hover:bg-[#F8F9FA] hover:text-[#111827]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <h3 className="mt-2 text-base font-bold text-[#111827]">
              Enter 4-digit PIN to override cooldown
            </h3>

            <div className="mt-4 flex justify-center gap-3">
              {[0, 1, 2, 3].map((idx) => (
                <span
                  key={idx}
                  className={`flex h-11 w-11 items-center justify-center rounded-2xl border text-lg font-bold ${
                    overridePinEntry.length > idx
                      ? "border-[#0F766E] bg-[#0F766E] text-white"
                      : "border-[#E5E7EB] bg-[#F8F9FA] text-[#4B5563]"
                  }`}
                >
                  {overridePinEntry.length > idx ? "•" : ""}
                </span>
              ))}
            </div>

            {overridePinError && (
              <p className="mt-2.5 text-xs font-semibold text-[#DC2626]">
                {overridePinError}
              </p>
            )}

            <div className="mt-5 grid grid-cols-3 gap-2">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                <button
                  key={d}
                  type="button"
                  disabled={isSubmittingOverride}
                  onClick={() => void handleOverridePinDigit(d)}
                  className="rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] py-3 text-base font-bold text-[#111827] hover:bg-[#F0FDFA] hover:text-[#0F766E] active:scale-95 disabled:opacity-60"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setOverridePinEntry("")}
                className="rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] py-3 text-xs font-semibold text-[#4B5563] hover:bg-[#F8F9FA]"
              >
                Clear
              </button>
              <button
                type="button"
                disabled={isSubmittingOverride}
                onClick={() => void handleOverridePinDigit("0")}
                className="rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] py-3 text-base font-bold text-[#111827] hover:bg-[#F0FDFA] hover:text-[#0F766E] active:scale-95 disabled:opacity-60"
              >
                0
              </button>
              <button
                type="button"
                aria-label="Backspace"
                onClick={() => setOverridePinEntry((p) => p.slice(0, -1))}
                className="flex items-center justify-center rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] py-3 text-[#4B5563] hover:bg-[#F8F9FA]"
              >
                <Delete className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
