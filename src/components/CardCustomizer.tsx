"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Check,
  Loader2,
  Rocket,
  Smartphone,
  Upload,
  X,
} from "lucide-react";
import { BRAND_COLOR_PRESETS, normalizeHex } from "@/lib/colors";
import { createClient } from "@/lib/supabase/client";
import { Futuristic3DCard } from "./Futuristic3DCard";

interface CardCustomizerProps {
  initialLoggedIn: boolean;
  supabaseConfigured: boolean;
  onBack: () => void;
}

const STAMP_COUNTS = [5, 6, 8, 10, 12];

export function CardCustomizer({
  initialLoggedIn,
  supabaseConfigured,
  onBack,
}: CardCustomizerProps) {
  const router = useRouter();

  const [shopName, setShopName] = useState("NextVisit");
  const [brandColor, setBrandColor] = useState("#18181B");
  const [textColorMode, setTextColorMode] = useState<"auto" | "light" | "dark">("auto");
  const [stampsRequired, setStampsRequired] = useState(8);
  const [rewardTitle, setRewardTitle] = useState("Free Coffee");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null);

  const [walletPlatform, setWalletPlatform] = useState<"apple" | "google">("apple");
  const [previewStamps, setPreviewStamps] = useState(3);

  // Auth & launch state
  const [isLoggedIn, setIsLoggedIn] = useState(initialLoggedIn);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<"signup" | "login">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  function handleLogoChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setErrorMsg("Logo must be under 4 MB.");
      return;
    }
    setErrorMsg(null);
    setLogoFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setLogoPreviewUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  function clearLogo() {
    setLogoFile(null);
    setLogoPreviewUrl(null);
  }

  function persistDraftToStorage() {
    try {
      localStorage.setItem(
        "nextvisit_card_draft",
        JSON.stringify({
          shopName: shopName.trim() || "My Shop",
          brandColor: normalizeHex(brandColor),
          stampsRequired,
          rewardTitle: rewardTitle.trim() || "Free Reward",
        })
      );
    } catch {
      // Ignore storage errors
    }
  }

  async function saveProgramAndRedirect() {
    const formData = new FormData();
    formData.append("shopName", shopName.trim() || "My Shop");
    formData.append("brandColor", normalizeHex(brandColor));
    formData.append("stampsRequired", String(stampsRequired));
    formData.append("rewardTitle", rewardTitle.trim() || "Free Coffee");
    if (logoFile) {
      formData.append("logo", logoFile);
    }

    const res = await fetch("/api/merchants/launch", {
      method: "POST",
      body: formData,
    });

    const data = (await res.json()) as { error?: string; programId?: string };

    if (!res.ok) {
      throw new Error(data.error || "Could not save your loyalty program.");
    }

    try {
      localStorage.removeItem("nextvisit_card_draft");
    } catch {
      // Ignore
    }

    router.push("/dashboard");
    router.refresh();
  }

  async function handleLaunchClick() {
    setErrorMsg(null);
    setNoticeMsg(null);

    if (!supabaseConfigured) {
      setErrorMsg(
        "Supabase credentials are not configured in .env.local yet. Add NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, and SUPABASE_SECRET_KEY to launch."
      );
      return;
    }

    if (!shopName.trim()) {
      setErrorMsg("Please enter your shop name.");
      return;
    }

    if (!rewardTitle.trim()) {
      setErrorMsg("Please enter a reward title.");
      return;
    }

    persistDraftToStorage();
    setIsSubmitting(true);
    try {
      await saveProgramAndRedirect();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to launch card.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleAuthSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    setIsSubmitting(true);

    try {
      const supabase = createClient();

      if (authMode === "signup") {
        const res = await fetch("/api/auth/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: email.trim(),
            password,
          }),
        });
        const data = (await res.json()) as {
          error?: string;
          needsConfirmation?: boolean;
        };
        if (!res.ok) {
          throw new Error(data.error || "Sign up failed.");
        }
        if (data.needsConfirmation) {
          setNoticeMsg(
            "Check your email to confirm your account, then log in to finish launching your card."
          );
          setIsSubmitting(false);
          return;
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) {
          throw error;
        }
      }

      setIsLoggedIn(true);
      setShowAuthModal(false);
      await saveProgramAndRedirect();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Authentication failed. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-sm font-medium text-slate-200 backdrop-blur-xl transition-colors hover:bg-white/10 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          All card styles
        </button>

        <div className="text-xs font-medium text-cyan-200/80">
          Step 2 of 2 · Customize your Stamps Card
        </div>
      </div>

      {errorMsg && !showAuthModal && (
        <div className="rounded-2xl border border-red-400/35 bg-red-500/15 px-4 py-3 text-sm text-red-200">
          {errorMsg}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left: Frosted Glass Controls */}
        <div className="space-y-6 rounded-3xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-xl lg:col-span-7 sm:p-8">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-white">
              Card details
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Every edit updates your interactive 3D Apple &amp; Google Wallet pass live.
            </p>
          </div>

          {/* Shop Name */}
          <div>
            <label
              htmlFor="shop-name"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
            >
              Shop name
            </label>
            <input
              id="shop-name"
              type="text"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              placeholder="e.g. NextVisit"
              maxLength={48}
              className="mt-2 w-full rounded-2xl border border-white/15 bg-white/[0.05] px-4 py-3 text-sm font-medium text-white placeholder:text-slate-500 outline-none transition-all focus:border-cyan-400 focus:bg-white/[0.08]"
            />
          </div>

          {/* Logo Upload */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Shop logo (optional)
            </label>
            <div className="mt-2 flex flex-wrap items-center gap-4">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-dashed border-white/25 bg-white/[0.04] px-4 py-3 text-sm font-medium text-slate-200 transition-colors hover:border-cyan-400/60 hover:bg-white/[0.08]">
                <Upload className="h-4 w-4 text-cyan-300" />
                <span>{logoFile ? logoFile.name : "Upload PNG or JPG"}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleLogoChange}
                  className="sr-only"
                />
              </label>

              {logoPreviewUrl && (
                <button
                  type="button"
                  onClick={clearLogo}
                  className="inline-flex items-center gap-1 rounded-full border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10"
                >
                  <X className="h-3.5 w-3.5" />
                  Remove
                </button>
              )}
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              Uploaded securely to Supabase Storage (`shop-logos`).
            </p>
          </div>

          {/* Brand Background Color */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Brand background color
            </label>
            <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
              {BRAND_COLOR_PRESETS.map((preset) => {
                const active =
                  normalizeHex(brandColor) === normalizeHex(preset.hex);
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    onClick={() => setBrandColor(preset.hex)}
                    title={preset.name}
                    className={`flex h-9 w-9 items-center justify-center rounded-full border transition-transform hover:scale-105 ${
                      active
                        ? "ring-2 ring-cyan-400 ring-offset-2 ring-offset-[#06080F] border-white/40"
                        : "border-white/20"
                    }`}
                    style={{ backgroundColor: preset.hex }}
                  >
                    {active && (
                      <Check
                        className={`h-4 w-4 ${
                          preset.hex === "#F5F0E6" || preset.hex === "#E0F2FE"
                            ? "text-zinc-900"
                            : "text-white"
                        }`}
                      />
                    )}
                  </button>
                );
              })}

              <label className="ml-1 flex cursor-pointer items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-3 py-1.5 font-mono text-xs font-medium text-slate-200">
                <input
                  type="color"
                  value={normalizeHex(brandColor)}
                  onChange={(e) => setBrandColor(e.target.value.toUpperCase())}
                  className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0"
                />
                {normalizeHex(brandColor)}
              </label>
            </div>
          </div>

          {/* Text Color Mode */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Text color preview
            </label>
            <div className="mt-2 inline-flex rounded-full border border-white/15 bg-white/[0.04] p-1">
              {(
                [
                  { id: "auto", label: "Auto contrast" },
                  { id: "light", label: "Light text" },
                  { id: "dark", label: "Dark text" },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setTextColorMode(option.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                    textColorMode === option.id
                      ? "bg-white text-slate-950 shadow-xs"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {/* Stamps Required */}
          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Stamps required for reward
              </label>
              <span className="font-mono text-sm font-bold text-cyan-300">
                {stampsRequired} stamps
              </span>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-2">
              {STAMP_COUNTS.map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => {
                    setStampsRequired(count);
                    if (previewStamps > count) setPreviewStamps(count);
                  }}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition-all ${
                    stampsRequired === count
                      ? "bg-white text-slate-950"
                      : "border border-white/15 bg-white/[0.04] text-slate-300 hover:bg-white/10"
                  }`}
                >
                  {count}
                </button>
              ))}
              <input
                type="number"
                min={2}
                max={20}
                value={stampsRequired}
                onChange={(e) => {
                  const val = Math.max(2, Math.min(20, Number(e.target.value) || 8));
                  setStampsRequired(val);
                  if (previewStamps > val) setPreviewStamps(val);
                }}
                className="w-20 rounded-full border border-white/15 bg-white/[0.05] px-3 py-2 text-center font-mono text-sm font-semibold text-white outline-none focus:border-cyan-400"
                aria-label="Custom stamps count"
              />
            </div>
          </div>

          {/* Reward Title */}
          <div>
            <label
              htmlFor="reward-title"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
            >
              Reward title
            </label>
            <input
              id="reward-title"
              type="text"
              value={rewardTitle}
              onChange={(e) => setRewardTitle(e.target.value)}
              placeholder="e.g. Free Coffee"
              maxLength={60}
              className="mt-2 w-full rounded-2xl border border-white/15 bg-white/[0.05] px-4 py-3 text-sm font-medium text-white placeholder:text-slate-500 outline-none transition-all focus:border-cyan-400 focus:bg-white/[0.08]"
            />
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={handleLaunchClick}
              disabled={isSubmitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400 px-6 py-4 text-sm font-bold text-slate-950 shadow-[0_0_28px_rgba(6,182,212,0.4)] transition-all hover:brightness-110 disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Launching your card...
                </>
              ) : (
                <>
                  <Rocket className="h-4 w-4" />
                  Launch Card Now
                </>
              )}
            </button>

            {!isLoggedIn && (
              <p className="text-center text-xs text-slate-400">
                Creates your live card &amp; QR code immediately—no email
                confirmation required.{" "}
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("login");
                    setShowAuthModal(true);
                  }}
                  className="font-semibold text-cyan-300 underline hover:text-white"
                >
                  Log in to an existing account
                </button>
              </p>
            )}
          </div>
        </div>

        {/* Right: Sticky Live 3D Holographic Pass Preview */}
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-xl">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-200">
                <Smartphone className="h-3.5 w-3.5" />
                Live 3D pass preview
              </span>

              <div className="inline-flex rounded-full border border-white/15 bg-white/[0.04] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setWalletPlatform("apple")}
                  className={`rounded-full px-3 py-1 font-semibold transition-all ${
                    walletPlatform === "apple"
                      ? "bg-white text-slate-950 shadow-xs"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Apple
                </button>
                <button
                  type="button"
                  onClick={() => setWalletPlatform("google")}
                  className={`rounded-full px-3 py-1 font-semibold transition-all ${
                    walletPlatform === "google"
                      ? "bg-white text-slate-950 shadow-xs"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Google
                </button>
              </div>
            </div>

            <Futuristic3DCard
              shopName={shopName}
              brandColor={brandColor}
              textColorMode={textColorMode}
              logoUrl={logoPreviewUrl}
              stampsRequired={stampsRequired}
              currentStamps={previewStamps}
              rewardTitle={rewardTitle}
              memberName="Alex Rivera"
              memberCode="Q7K2ZD"
              walletPlatform={walletPlatform}
              theme="custom"
            />

            <div className="mt-4 flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-xs">
              <span className="font-medium text-slate-300">Preview state:</span>
              <div className="flex items-center gap-1.5">
                {[0, Math.min(3, stampsRequired), stampsRequired].map((num, idx) => (
                  <button
                    key={`${num}-${idx}`}
                    type="button"
                    onClick={() => setPreviewStamps(num)}
                    className={`rounded-full px-2.5 py-1 font-mono font-semibold transition-colors ${
                      previewStamps === num
                        ? "bg-white text-slate-950"
                        : "bg-white/[0.06] text-slate-300 ring-1 ring-white/15 hover:bg-white/15"
                    }`}
                  >
                    {num}/{stampsRequired}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Auth Modal for Existing Accounts */}
      {showAuthModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md">
          <div className="w-full max-w-md rounded-3xl border border-white/15 bg-slate-950 p-6 text-white shadow-2xl sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-xl font-bold tracking-tight">
                  {authMode === "signup"
                    ? "Save & launch your card"
                    : "Log in to launch"}
                </h3>
                <p className="mt-1 text-sm text-slate-400">
                  Attach this card to your NextVisit account.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAuthModal(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 rounded-full bg-white/[0.06] p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setAuthMode("signup");
                  setErrorMsg(null);
                }}
                className={`rounded-full py-2 transition-all ${
                  authMode === "signup"
                    ? "bg-white text-slate-950 shadow-xs"
                    : "text-slate-400"
                }`}
              >
                Create account
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode("login");
                  setErrorMsg(null);
                }}
                className={`rounded-full py-2 transition-all ${
                  authMode === "login"
                    ? "bg-white text-slate-950 shadow-xs"
                    : "text-slate-400"
                }`}
              >
                Log in
              </button>
            </div>

            {errorMsg && (
              <div className="mt-4 rounded-2xl border border-red-400/30 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-200">
                {errorMsg}
              </div>
            )}

            {noticeMsg && (
              <div className="mt-4 rounded-2xl border border-emerald-400/30 bg-emerald-500/15 px-3.5 py-2.5 text-xs text-emerald-200">
                {noticeMsg}
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@yourshop.com"
                  className="mt-1.5 w-full rounded-2xl border border-white/15 bg-white/[0.05] px-4 py-3 text-sm text-white outline-none focus:border-cyan-400 focus:bg-white/[0.08]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="mt-1.5 w-full rounded-2xl border border-white/15 bg-white/[0.05] px-4 py-3 text-sm text-white outline-none focus:border-cyan-400 focus:bg-white/[0.08]"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400 px-5 py-3.5 text-sm font-bold text-slate-950 transition-all hover:brightness-110 disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {authMode === "signup"
                      ? "Creating & launching..."
                      : "Signing in..."}
                  </>
                ) : authMode === "signup" ? (
                  "Create account & Launch Card"
                ) : (
                  "Log in & Launch Card"
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </motion.div>
  );
}
