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
  CheckCircle2,
  Delete,
  ExternalLink,
  Loader2,
  Lock,
  Plus,
  Sparkles,
  Stamp,
  Star,
  X,
} from "lucide-react";
import type { CustomerPass, LoyaltyProgram, Merchant } from "@/types/loyalty";
import { getContrastTextColor, normalizeHex } from "@/lib/colors";

interface KioskClientProps {
  merchant: Merchant;
  program: LoyaltyProgram;
  kioskPin: string;
  lanOrigin: string | null;
  googleReviewUrl?: string;
  askAfterEnabled?: boolean;
  askAfterVisit?: number;
}

const KIOSK_QR_ELEMENT_ID = "nextvisit-kiosk-qr-reader";

export function KioskClient({
  merchant,
  program,
  kioskPin,
  lanOrigin,
  googleReviewUrl = "",
  askAfterEnabled = true,
  askAfterVisit = 2,
}: KioskClientProps) {
  const router = useRouter();
  const scannerRef = useRef<{
    stop: () => Promise<void>;
    clear: () => void;
  } | null>(null);

  const [mode, setMode] = useState<"idle" | "checkin" | "success">("idle");
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [stampedPass, setStampedPass] = useState<CustomerPass | null>(null);

  // 4-Digit Exit PIN Modal
  const [showExitModal, setShowExitModal] = useState(false);
  const [pinEntry, setPinEntry] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);

  const expectedPin =
    kioskPin && /^\d{4}$/.test(kioskPin) ? kioskPin : "1234";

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
  const joinUrl = `${baseUrl}/join/${program.id}`;

  const bg = normalizeHex(merchant.brand_color);
  const fg = getContrastTextColor(bg);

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

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, [stopCamera]);

  const reviewUrl = `${baseUrl}/review/${program.id}`;

  const showKioskReviewPrompt = Boolean(
    stampedPass &&
      (stampedPass.current_stamps >= program.stamps_required ||
        (askAfterEnabled && stampedPass.current_stamps === askAfterVisit))
  );

  // Auto-reset celebration screen back to idle (longer delay if review prompt shown)
  useEffect(() => {
    if (mode !== "success") return;
    const timer = setTimeout(
      () => {
        setMode("idle");
        setStampedPass(null);
        setQuery("");
        setErrorMsg(null);
      },
      showKioskReviewPrompt ? 11000 : 6000
    );
    return () => clearTimeout(timer);
  }, [mode, showKioskReviewPrompt]);

  const executeStamp = useCallback(async (lookupValue: string) => {
    const trimmed = lookupValue.trim();
    if (!trimmed) return;
    setIsLoading(true);
    setErrorMsg(null);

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
            "No pass matched that phone number or code. Scan the QR on the left to join!"
        );
      }

      const stampRes = await fetch("/api/passes/stamp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passId: lookupData.pass.id }),
      });
      const stampData = (await stampRes.json()) as {
        pass?: CustomerPass;
        error?: string;
      };
      if (!stampRes.ok || !stampData.pass) {
        throw new Error(stampData.error || "Could not add stamp.");
      }

      setStampedPass(stampData.pass);
      setMode("success");
      setQuery("");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not stamp card."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  async function startCamera() {
    setCameraError(null);
    setErrorMsg(null);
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
          ? `Camera unavailable (${err.message}). Enter your phone number below.`
          : "Camera unavailable. Enter your phone number below."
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
      if (next === expectedPin) {
        void stopCamera();
        router.push("/dashboard/shop");
      } else {
        setPinError("Incorrect 4-digit shop PIN");
        setTimeout(() => setPinEntry(""), 350);
      }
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
    <div className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-[#F7F6F2] text-zinc-950">
      {/* Minimal Distraction-Free Kiosk Header */}
      <header className="flex items-center justify-between border-b border-zinc-200/80 bg-white/90 px-5 py-3.5 backdrop-blur-xl sm:px-8">
        <div className="flex items-center gap-3">
          {merchant.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={merchant.logo_url}
              alt={merchant.shop_name}
              className="h-9 w-9 rounded-xl object-cover ring-1 ring-black/10"
            />
          ) : (
            <span
              className="flex h-9 w-9 items-center justify-center rounded-xl text-xs font-extrabold"
              style={{ backgroundColor: bg, color: fg }}
            >
              {initials}
            </span>
          )}
          <div>
            <p className="text-base font-bold tracking-tight text-zinc-950">
              {merchant.shop_name}
            </p>
            <p className="text-[11px] font-medium text-zinc-500">
              {program.stamps_required} stamps → {program.reward_title}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setPinEntry("");
            setPinError(null);
            setShowExitModal(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950"
        >
          <Lock className="h-3.5 w-3.5" />
          Exit Kiosk
        </button>
      </header>

      {/* Main Split Display */}
      <main className="mx-auto grid w-full max-w-5xl flex-1 items-stretch gap-6 p-5 sm:p-8 lg:grid-cols-12">
        {/* Left: New Customer QR Signup Display */}
        <section
          className="flex flex-col items-center justify-center rounded-3xl p-7 text-center shadow-lg lg:col-span-5"
          style={{ backgroundColor: bg, color: fg }}
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider">
            <Sparkles className="h-3.5 w-3.5" />
            New Customers
          </span>

          <h1 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Get your digital stamp card
          </h1>
          <p className="mt-1.5 text-sm opacity-85">
            Scan with your phone camera · Takes 10 seconds
          </p>

          <div className="mt-7 inline-block rounded-3xl bg-white p-5 text-zinc-950 shadow-2xl">
            <QRCodeSVG value={joinUrl} size={200} />
            <p className="mt-3 text-xs font-bold text-zinc-700">
              Apple Wallet &amp; Google Wallet
            </p>
          </div>
        </section>

        {/* Right: Self-Serve Check-in ("Tap to Stamp Your Card") */}
        <section className="flex flex-col justify-center rounded-3xl border border-zinc-200/90 bg-white p-6 shadow-sm sm:p-10 lg:col-span-7">
          {mode === "idle" && (
            <div className="mx-auto flex w-full max-w-md flex-col items-center text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-3xl bg-zinc-100 text-zinc-900">
                <Stamp className="h-7 w-7" />
              </span>
              <h2 className="mt-5 text-2xl font-extrabold tracking-tight text-zinc-950 sm:text-3xl">
                Already have a card?
              </h2>
              <p className="mt-2 text-sm text-zinc-600">
                Check in at the counter to collect today&apos;s stamp toward{" "}
                <strong className="text-zinc-950">{program.reward_title}</strong>.
              </p>

              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setMode("checkin");
                }}
                className="mt-8 flex w-full items-center justify-center gap-3 rounded-3xl px-8 py-6 text-xl font-extrabold shadow-xl transition-transform hover:scale-[1.01] active:scale-[0.98]"
                style={{ backgroundColor: bg, color: fg }}
              >
                <Plus className="h-6 w-6" />
                Tap to Stamp Your Card
              </button>

              <p className="mt-4 text-xs text-zinc-400">
                Use your phone number, 6-character code, or pass QR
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
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-950"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>
                <span className="text-xs font-semibold text-zinc-400">
                  Counter Check-In
                </span>
              </div>

              <div>
                <h2 className="text-xl font-bold tracking-tight text-zinc-950">
                  Enter phone number or scan pass
                </h2>
                <p className="mt-1 text-xs text-zinc-500">
                  Instant +1 stamp for today&apos;s visit.
                </p>
              </div>

              {errorMsg && (
                <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                  {errorMsg}
                </div>
              )}

              {cameraError && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
                  {cameraError}
                </div>
              )}

              {/* Camera QR Reader Slot */}
              <div
                id={KIOSK_QR_ELEMENT_ID}
                className={`overflow-hidden rounded-2xl bg-zinc-950 ${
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
                  className="w-full rounded-2xl border border-zinc-200 bg-[#F7F6F2] px-4 py-4 text-base font-semibold text-zinc-950 outline-none focus:border-zinc-950 focus:bg-white"
                />

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <button
                    type="submit"
                    disabled={isLoading || !query.trim()}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl px-5 py-4 text-base font-bold shadow-sm transition-all disabled:opacity-50"
                    style={{ backgroundColor: bg, color: fg }}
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
                    className="inline-flex items-center justify-center gap-2 rounded-2xl border border-zinc-200 bg-zinc-50 px-5 py-4 text-sm font-semibold text-zinc-800 hover:bg-zinc-100"
                  >
                    {isCameraActive ? (
                      <>
                        <CameraOff className="h-4 w-4" />
                        Stop Camera
                      </>
                    ) : (
                      <>
                        <Camera className="h-4 w-4" />
                        Scan Pass QR
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          )}

          {mode === "success" && stampedPass && (
            <div className="mx-auto flex w-full max-w-md flex-col items-center text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-9 w-9" />
              </span>
              <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-zinc-950">
                Stamped, {stampedPass.customer_name}!
              </h2>
              <p className="mt-1.5 text-sm text-zinc-600">
                You now have{" "}
                <strong className="text-zinc-950">
                  {stampedPass.current_stamps} / {program.stamps_required}
                </strong>{" "}
                stamps toward {program.reward_title}.
              </p>

              {/* Visual Stamp Progress Pills */}
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {Array.from({ length: program.stamps_required }).map((_, i) => {
                  const filled = i < stampedPass.current_stamps;
                  return (
                    <span
                      key={i}
                      className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
                        filled
                          ? "text-white shadow-xs"
                          : "border border-zinc-200 bg-zinc-50 text-zinc-400"
                      }`}
                      style={
                        filled ? { backgroundColor: bg, color: fg } : undefined
                      }
                    >
                      {filled ? "✓" : i + 1}
                    </span>
                  );
                })}
              </div>

              {showKioskReviewPrompt && (
                <div className="mt-6 w-full rounded-2xl border border-amber-300 bg-amber-50 p-4 text-left">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="flex items-center gap-1.5 text-sm font-extrabold text-zinc-950">
                        <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                        {stampedPass.current_stamps >= program.stamps_required
                          ? "Card Complete! Leave a Google Review"
                          : `Enjoyed visit #${stampedPass.current_stamps}?`}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-600">
                        Scan on your phone or tap below to rate your visit.
                      </p>
                      <a
                        href={googleReviewUrl.trim() || reviewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-zinc-950 px-4 py-2 text-xs font-bold text-white hover:bg-zinc-800"
                      >
                        Leave a Google Review
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                    <div className="shrink-0 rounded-xl bg-white p-2 shadow-2xs">
                      <QRCodeSVG value={reviewUrl} size={68} />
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
                className="mt-7 rounded-full border border-zinc-200 px-6 py-2.5 text-xs font-semibold text-zinc-600 hover:bg-zinc-100"
              >
                Done (auto-resets in {showKioskReviewPrompt ? "11s" : "6s"})
              </button>
            </div>
          )}
        </section>
      </main>

      {/* 4-Digit Shop PIN Modal to Exit Kiosk */}
      {showExitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xs rounded-3xl bg-white p-6 text-center shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                <Lock className="h-3.5 w-3.5" />
                Staff Exit PIN
              </span>
              <button
                type="button"
                onClick={() => setShowExitModal(false)}
                className="rounded-full p-1 text-zinc-400 hover:bg-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <h3 className="mt-2 text-lg font-bold text-zinc-950">
              Enter 4-digit shop PIN
            </h3>

            {/* PIN Dots */}
            <div className="mt-4 flex justify-center gap-3">
              {[0, 1, 2, 3].map((idx) => (
                <span
                  key={idx}
                  className={`flex h-11 w-11 items-center justify-center rounded-2xl border text-lg font-bold ${
                    pinEntry.length > idx
                      ? "border-zinc-950 bg-zinc-950 text-white"
                      : "border-zinc-200 bg-[#F7F6F2] text-zinc-400"
                  }`}
                >
                  {pinEntry.length > idx ? "•" : ""}
                </span>
              ))}
            </div>

            {pinError && (
              <p className="mt-2.5 text-xs font-semibold text-red-600">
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
                  className="rounded-2xl bg-[#F7F6F2] py-3 text-base font-bold text-zinc-950 hover:bg-zinc-200 active:scale-95"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPinEntry("")}
                className="rounded-2xl bg-zinc-100 py-3 text-xs font-semibold text-zinc-600 hover:bg-zinc-200"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => handlePinDigit("0")}
                className="rounded-2xl bg-[#F7F6F2] py-3 text-base font-bold text-zinc-950 hover:bg-zinc-200 active:scale-95"
              >
                0
              </button>
              <button
                type="button"
                aria-label="Backspace"
                onClick={() => setPinEntry((p) => p.slice(0, -1))}
                className="flex items-center justify-center rounded-2xl bg-zinc-100 py-3 text-zinc-700 hover:bg-zinc-200"
              >
                <Delete className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-4 text-[11px] text-zinc-400">
              {expectedPin === "1234"
                ? "Default shop PIN is 1234 · Editable in Shop Hub"
                : "Enter your shop PIN to return to Shop Hub"}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
