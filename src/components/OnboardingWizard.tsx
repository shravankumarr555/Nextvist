"use client";

import { useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  MapPin,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import {
  CATEGORY_PRESETS,
  INDIAN_LOCALITY_SUGGESTIONS,
  ONBOARDING_GOALS,
  getStampSliderHelper,
  type CategoryId,
} from "@/lib/onboarding-presets";
import { BRAND_COLOR_PRESETS, normalizeHex } from "@/lib/colors";
import {
  CategoryIcon,
  StorefrontWalkByPreview,
  WalletWizardPreview,
} from "./OnboardingPreviews";

interface OnboardingWizardProps {
  initialLoggedIn: boolean;
  initialEmail: string | null;
  supabaseConfigured: boolean;
}

type WalkByPresetId = "dynamic" | "invitation" | "reminder" | "custom";

export function OnboardingWizard({
  initialLoggedIn,
  initialEmail,
  supabaseConfigured,
}: OnboardingWizardProps) {
  const router = useRouter();

  const [step, setStep] = useState(1);

  // Step 1: Category
  const [categoryId, setCategoryId] = useState<CategoryId>("hair_salon");
  const activeCategory = useMemo(
    () => CATEGORY_PRESETS.find((c) => c.id === categoryId) ?? CATEGORY_PRESETS[0],
    [categoryId]
  );

  // Step 2: Business Name, PIN, optional Logo & Brand Color
  const [shopName, setShopName] = useState("Atelier Studio");
  const [shopNameEdited, setShopNameEdited] = useState(false);
  const [pinCode, setPinCode] = useState("");
  const [brandColor, setBrandColor] = useState("#4A044E");
  const [accentColor, setAccentColor] = useState("#F472B6");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null);

  // Step 3: Goal
  const [goal, setGoal] = useState<string>(ONBOARDING_GOALS[0]);

  // Step 4: Stamps Required (4 to 12)
  const [stampsRequired, setStampsRequired] = useState(8);

  // Step 5: Reward
  const [rewardTitle, setRewardTitle] = useState("A free blow-dry");

  // Step 6: Address
  const [address, setAddress] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);

  // Steps 7 & 8: Walk-by Lock Screen Message
  const [walkByPreset, setWalkByPreset] = useState<WalkByPresetId>("dynamic");
  const [customWalkBy, setCustomWalkBy] = useState("");

  // Step 9: Account Creation
  const [email, setEmail] = useState(initialEmail ?? "");
  const [ownerName, setOwnerName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [password, setPassword] = useState("");
  const [useExistingSession, setUseExistingSession] = useState(initialLoggedIn);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const effectiveShopName = shopName.trim() || activeCategory.defaultShopName;

  const walkByOptions = useMemo(
    () => [
      {
        id: "dynamic" as const,
        label: "Changes with their card",
        message: `You're near ${effectiveShopName}. 2 stamps to go.`,
      },
      {
        id: "invitation" as const,
        label: "An invitation",
        message: "Passing by? Come in for your next stamp.",
      },
      {
        id: "reminder" as const,
        label: "A reminder",
        message: activeCategory.walkByReminder,
      },
    ],
    [effectiveShopName, activeCategory.walkByReminder]
  );

  const activeWalkByMessage = useMemo(() => {
    if (walkByPreset === "custom") {
      return (
        customWalkBy.trim() ||
        `Passing by ${effectiveShopName}? Come in for your next stamp.`
      );
    }
    return (
      walkByOptions.find((o) => o.id === walkByPreset)?.message ??
      walkByOptions[0].message
    );
  }, [walkByPreset, customWalkBy, effectiveShopName, walkByOptions]);

  const filteredLocalities = useMemo(() => {
    const q = address.trim().toLowerCase();
    if (!q) return INDIAN_LOCALITY_SUGGESTIONS.slice(0, 5);
    return INDIAN_LOCALITY_SUGGESTIONS.filter((loc) =>
      loc.toLowerCase().includes(q)
    ).slice(0, 5);
  }, [address]);

  function handleSelectCategory(presetId: CategoryId) {
    const preset =
      CATEGORY_PRESETS.find((c) => c.id === presetId) ?? CATEGORY_PRESETS[0];
    setCategoryId(presetId);
    setBrandColor(preset.brandColor);
    setAccentColor(preset.accentColor);
    setRewardTitle(preset.rewardPresets[0]);
    if (!shopNameEdited) {
      setShopName(preset.defaultShopName);
    }
  }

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

  function nextStep() {
    setErrorMsg(null);
    if (step === 2 && !shopName.trim()) {
      setErrorMsg("Please enter your business name.");
      return;
    }
    if (step === 5 && !rewardTitle.trim()) {
      setErrorMsg("Please choose or write a reward.");
      return;
    }
    setStep((prev) => Math.min(9, prev + 1));
  }

  function prevStep() {
    setErrorMsg(null);
    setStep((prev) => Math.max(1, prev - 1));
  }

  async function handleSaveCard(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!supabaseConfigured) {
      setErrorMsg(
        "Supabase credentials are not configured in .env.local yet. Add NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, and SUPABASE_SECRET_KEY."
      );
      return;
    }

    if (!useExistingSession) {
      if (!email.trim()) {
        setErrorMsg("Please enter your email address.");
        return;
      }
      if (password.length < 8) {
        setErrorMsg("Please choose a password of at least 8 characters.");
        return;
      }
    }

    setIsSubmitting(true);
    try {
      try {
        localStorage.setItem(
          "nextvisit_onboarding_extra",
          JSON.stringify({
            category: activeCategory.label,
            shopName: effectiveShopName,
            pinCode: pinCode.trim(),
            goal,
            address: address.trim(),
            walkByMessage: activeWalkByMessage,
            ownerName: ownerName.trim(),
            whatsapp: whatsapp.trim(),
          })
        );
      } catch {
        // Ignore storage errors
      }

      const formData = new FormData();
      formData.append("shopName", effectiveShopName);
      formData.append("brandColor", normalizeHex(brandColor));
      formData.append("stampsRequired", String(stampsRequired));
      formData.append("rewardTitle", rewardTitle.trim() || activeCategory.rewardPresets[0]);
      formData.append("category", activeCategory.label);
      formData.append("goal", goal);
      if (pinCode.trim()) formData.append("pinCode", pinCode.trim());
      if (address.trim()) formData.append("address", address.trim());
      formData.append("walkByMessage", activeWalkByMessage);
      if (ownerName.trim()) formData.append("ownerName", ownerName.trim());
      if (whatsapp.trim()) formData.append("whatsapp", whatsapp.trim());

      if (!useExistingSession) {
        formData.append("email", email.trim());
        formData.append("password", password);
      }

      if (logoFile) {
        formData.append("logo", logoFile);
      }

      const res = await fetch("/api/merchants/launch", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Could not save your card.");
      }

      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to save your card."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const isStorefrontPreview = step >= 6 && step <= 8;

  return (
    <div className="mx-auto w-full max-w-2xl pb-12">
      {/* Top Progress Strip */}
      <div className="mb-5 flex items-center justify-between gap-4">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-1 text-xs font-semibold text-cyan-200 backdrop-blur-xl">
          <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
          Step {step} of 9
        </span>

        <div className="flex flex-1 max-w-[220px] items-center gap-1">
          {Array.from({ length: 9 }).map((_, idx) => (
            <div
              key={idx}
              className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                idx + 1 <= step
                  ? "bg-gradient-to-r from-cyan-400 to-emerald-400"
                  : "bg-white/10"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Sticky Top Live Preview */}
      <div className="sticky top-[68px] z-30 mb-5 rounded-3xl border border-white/10 bg-[#070B14]/90 p-4 shadow-2xl backdrop-blur-2xl sm:p-5">
        <AnimatePresence mode="wait">
          {isStorefrontPreview ? (
            <motion.div
              key="storefront-preview"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.28 }}
            >
              <StorefrontWalkByPreview
                shopName={effectiveShopName}
                brandColor={brandColor}
                accentColor={accentColor}
                address={address}
                walkByMessage={activeWalkByMessage}
              />
            </motion.div>
          ) : (
            <motion.div
              key="wallet-preview"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.28 }}
            >
              <WalletWizardPreview
                shopName={effectiveShopName}
                brandColor={brandColor}
                accentColor={accentColor}
                logoUrl={logoPreviewUrl}
                icon={activeCategory.icon}
                stampsRequired={stampsRequired}
                rewardTitle={rewardTitle}
                memberName={ownerName.trim() || "Ana Silva"}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Interactive Card Sheet */}
      <div className="rounded-3xl border border-white/15 bg-white/[0.04] p-6 shadow-2xl backdrop-blur-2xl sm:p-8">
        {errorMsg && (
          <div className="mb-5 rounded-2xl border border-red-400/35 bg-red-500/15 px-4 py-3 text-sm text-red-200">
            {errorMsg}
          </div>
        )}

        {/* STEP 1: Category */}
        {step === 1 && (
          <div className="space-y-5">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                What kind of place do you run?
              </h1>
              <p className="mt-1 text-sm text-slate-400">
                Your card changes to match.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {CATEGORY_PRESETS.map((preset) => {
                const selected = preset.id === categoryId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectCategory(preset.id)}
                    className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition-all ${
                      selected
                        ? "border-cyan-400 bg-white/[0.1] shadow-[0_0_24px_rgba(34,211,238,0.2)]"
                        : "border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.06]"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span
                        className="flex h-9 w-9 items-center justify-center rounded-xl shadow-sm"
                        style={{
                          backgroundColor: preset.brandColor,
                          color: preset.accentColor,
                        }}
                      >
                        <CategoryIcon icon={preset.icon} className="h-4 w-4" />
                      </span>
                      {selected && (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-cyan-400 text-slate-950">
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                      )}
                    </div>
                    <p className="mt-3 text-sm font-bold text-white">
                      {preset.label}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {preset.shortHint}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 2: Business Name & PIN */}
        {step === 2 && (
          <div className="space-y-5">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                What is it called?
              </h1>
              <p className="mt-1 text-sm text-slate-400">
                This is how it will appear on the card.
              </p>
            </div>

            <div>
              <label
                htmlFor="wizard-shop-name"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Business name
              </label>
              <input
                id="wizard-shop-name"
                type="text"
                value={shopName}
                onChange={(e) => {
                  setShopNameEdited(true);
                  setShopName(e.target.value);
                }}
                placeholder="e.g. Atelier Studio"
                maxLength={48}
                className="mt-2 w-full rounded-2xl border border-white/15 bg-white/[0.06] px-4 py-3.5 text-sm font-medium text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label
                htmlFor="wizard-pin-code"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                PIN code
              </label>
              <input
                id="wizard-pin-code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={pinCode}
                onChange={(e) =>
                  setPinCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="560038"
                className="mt-2 w-full rounded-2xl border border-white/15 bg-white/[0.06] px-4 py-3.5 font-mono text-sm font-semibold text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
              />
              <p className="mt-1.5 text-xs text-slate-400">
                Your shop&apos;s 6-digit PIN code.
              </p>
            </div>

            {/* Optional Color + Logo Tweaks */}
            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-300">
                  Card color &amp; logo (optional)
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-3 py-1 text-xs font-medium text-cyan-200 hover:bg-white/10">
                  <Upload className="h-3.5 w-3.5" />
                  {logoFile ? logoFile.name : "Upload logo"}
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
                    onClick={() => {
                      setLogoFile(null);
                      setLogoPreviewUrl(null);
                    }}
                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white"
                  >
                    <X className="h-3 w-3" />
                    Reset to monogram
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {BRAND_COLOR_PRESETS.map((p) => (
                  <button
                    key={p.hex}
                    type="button"
                    onClick={() => setBrandColor(p.hex)}
                    title={p.name}
                    className={`h-7 w-7 rounded-full border border-white/25 transition-transform hover:scale-110 ${
                      normalizeHex(brandColor) === normalizeHex(p.hex)
                        ? "ring-2 ring-cyan-400 ring-offset-2 ring-offset-[#070B14]"
                        : ""
                    }`}
                    style={{ backgroundColor: p.hex }}
                  />
                ))}
                <label className="ml-1 flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-2.5 py-1 font-mono text-[11px] text-slate-200">
                  <input
                    type="color"
                    value={normalizeHex(brandColor)}
                    onChange={(e) => setBrandColor(e.target.value.toUpperCase())}
                    className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                  />
                  {normalizeHex(brandColor)}
                </label>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: Goal */}
        {step === 3 && (
          <div className="space-y-5">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                What should the card do for you?
              </h1>
              <p className="mt-1 text-sm text-slate-400">
                Pick the most important one.
              </p>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              {ONBOARDING_GOALS.map((item) => {
                const selected = goal === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setGoal(item)}
                    className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 text-left text-sm font-medium transition-all ${
                      selected
                        ? "border-cyan-400 bg-white/[0.1] text-white"
                        : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25 hover:bg-white/[0.06]"
                    }`}
                  >
                    <span>{item}</span>
                    {selected && (
                      <Check className="h-4 w-4 shrink-0 text-cyan-300" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 4: Stamps Count (4-12) */}
        {step === 4 && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                How many stamps fill the card?
              </h1>
              <p className="mt-1 text-sm text-slate-400">
                One stamp a visit. Pick any number from 4 to 12.
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-center">
              <p className="font-mono text-5xl font-extrabold text-white">
                {stampsRequired}
              </p>
              <p className="mt-1 text-xs font-semibold uppercase tracking-widest text-cyan-300">
                stamps to unlock reward
              </p>

              <input
                type="range"
                min={4}
                max={12}
                step={1}
                value={stampsRequired}
                onChange={(e) => setStampsRequired(Number(e.target.value))}
                className="mt-6 h-2 w-full cursor-pointer accent-cyan-400"
                aria-label="Stamps required"
              />

              <div className="mt-2 flex justify-between font-mono text-[11px] text-slate-500">
                <span>4</span>
                <span>6</span>
                <span>8</span>
                <span>10</span>
                <span>12</span>
              </div>

              <p className="mt-4 text-sm text-slate-300">
                {getStampSliderHelper(stampsRequired)}
              </p>
            </div>
          </div>
        )}

        {/* STEP 5: Reward */}
        {step === 5 && (
          <div className="space-y-5">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                What do they get when it&apos;s full?
              </h1>
              <p className="mt-1 text-sm text-slate-400">
                The reward for {stampsRequired} stamps. You can change it later.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {activeCategory.rewardPresets.map((preset) => {
                const selected = rewardTitle === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRewardTitle(preset)}
                    className={`rounded-full px-4 py-2.5 text-sm font-semibold transition-all ${
                      selected
                        ? "bg-white text-slate-950 shadow-sm"
                        : "border border-white/15 bg-white/[0.04] text-slate-200 hover:bg-white/10"
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>

            <div>
              <label
                htmlFor="wizard-reward-custom"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Or write your own
              </label>
              <input
                id="wizard-reward-custom"
                type="text"
                value={rewardTitle}
                onChange={(e) => setRewardTitle(e.target.value)}
                placeholder="e.g. Free flat white & croissant"
                maxLength={60}
                className="mt-2 w-full rounded-2xl border border-white/15 bg-white/[0.06] px-4 py-3.5 text-sm font-medium text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
              />
            </div>
          </div>
        )}

        {/* STEP 6: Location / Address */}
        {step === 6 && (
          <div className="space-y-5">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                Where is {effectiveShopName}?
              </h1>
              <p className="mt-1 text-sm text-slate-400">
                When a customer walks by, your card comes up on their lock screen.
              </p>
            </div>

            <div className="relative">
              <label
                htmlFor="wizard-address"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Your shop&apos;s address
              </label>
              <div className="relative mt-2">
                <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cyan-300" />
                <input
                  id="wizard-address"
                  type="text"
                  value={address}
                  onFocus={() => setShowSuggestions(true)}
                  onChange={(e) => {
                    setAddress(e.target.value);
                    setShowSuggestions(true);
                  }}
                  placeholder="Start typing street or locality (e.g. Indiranagar, Bengaluru)"
                  className="w-full rounded-2xl border border-white/15 bg-white/[0.06] py-3.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
                />
              </div>

              {showSuggestions && filteredLocalities.length > 0 && (
                <div className="mt-2 divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/15 bg-slate-950/95">
                  {filteredLocalities.map((loc) => (
                    <button
                      key={loc}
                      type="button"
                      onClick={() => {
                        setAddress(loc);
                        setShowSuggestions(false);
                      }}
                      className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs text-slate-200 transition-colors hover:bg-white/10"
                    >
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <span>{loc}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* STEP 7: Walk-by Lock-Screen Presets */}
        {step === 7 && (
          <div className="space-y-5">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                What should it say when they walk by?
              </h1>
              <p className="mt-1 text-sm text-slate-400">
                Tap one to see it on their phone.
              </p>
            </div>

            <div className="space-y-2.5">
              {walkByOptions.map((opt) => {
                const selected = walkByPreset === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setWalkByPreset(opt.id)}
                    className={`w-full rounded-2xl border p-4 text-left transition-all ${
                      selected
                        ? "border-cyan-400 bg-white/[0.1]"
                        : "border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.06]"
                    }`}
                  >
                    <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                      {opt.label}
                    </p>
                    <p className="mt-1 text-sm font-medium text-white">
                      &ldquo;{opt.message}&rdquo;
                    </p>
                  </button>
                );
              })}

              <div
                onClick={() => setWalkByPreset("custom")}
                className={`rounded-2xl border p-4 transition-all ${
                  walkByPreset === "custom"
                    ? "border-cyan-400 bg-white/[0.1]"
                    : "border-white/10 bg-white/[0.03]"
                }`}
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                  Write my own
                </p>
                <input
                  type="text"
                  value={customWalkBy}
                  onFocus={() => setWalkByPreset("custom")}
                  onChange={(e) => {
                    setWalkByPreset("custom");
                    setCustomWalkBy(e.target.value);
                  }}
                  placeholder={`Passing by ${effectiveShopName}? Come grab a stamp!`}
                  className="mt-2 w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 8: Walk-by Review & Make my card */}
        {step === 8 && (
          <div className="space-y-5">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                What should it say when they walk by?
              </h1>
              <p className="mt-1 text-sm text-slate-400">
                Looking great above! Review your walk-by message or tweak it below before we make your card.
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                Active walk-by lock-screen message
              </p>
              <p className="mt-1.5 text-sm font-semibold text-white">
                &ldquo;{activeWalkByMessage}&rdquo;
              </p>
            </div>

            <div className="grid gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-xs text-slate-300 sm:grid-cols-2">
              <div>
                <span className="text-slate-500">Business:</span>{" "}
                <span className="font-semibold text-white">{effectiveShopName}</span>
              </div>
              <div>
                <span className="text-slate-500">Stamps:</span>{" "}
                <span className="font-semibold text-white">
                  {stampsRequired} → {rewardTitle}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Goal:</span>{" "}
                <span className="font-semibold text-white">{goal}</span>
              </div>
              <div>
                <span className="text-slate-500">Location:</span>{" "}
                <span className="font-semibold text-white">
                  {address.trim() ? address.split(",")[0] : "Skipped (add anytime)"}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* STEP 9: Account & Save my card */}
        {step === 9 && (
          <form onSubmit={handleSaveCard} className="space-y-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                Your card is ready. Where should we keep it?
              </h1>
              <p className="mt-1 text-sm text-slate-400">
                Make an account and the card is in it, ready to use.
              </p>
            </div>

            {initialLoggedIn && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
                <span>
                  Signed in as <strong>{initialEmail || "your merchant account"}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setUseExistingSession((v) => !v)}
                  className="font-semibold underline hover:text-white"
                >
                  {useExistingSession
                    ? "Create a different account instead"
                    : "Save to current session"}
                </button>
              </div>
            )}

            {!useExistingSession && (
              <>
                <div>
                  <label
                    htmlFor="wizard-email"
                    className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
                  >
                    Your email
                  </label>
                  <input
                    id="wizard-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@shop.com"
                    className="mt-1.5 w-full rounded-2xl border border-white/15 bg-white/[0.06] px-4 py-3 text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="wizard-owner-name"
                    className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
                  >
                    Your name
                  </label>
                  <input
                    id="wizard-owner-name"
                    type="text"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="Alex Morgan"
                    className="mt-1.5 w-full rounded-2xl border border-white/15 bg-white/[0.06] px-4 py-3 text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="wizard-whatsapp"
                    className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
                  >
                    WhatsApp number, if you want our help
                  </label>
                  <input
                    id="wizard-whatsapp"
                    type="tel"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="98765 43210"
                    className="mt-1.5 w-full rounded-2xl border border-white/15 bg-white/[0.06] px-4 py-3 text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="wizard-password"
                    className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
                  >
                    Choose a password
                  </label>
                  <input
                    id="wizard-password"
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="mt-1.5 w-full rounded-2xl border border-white/15 bg-white/[0.06] px-4 py-3 text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
                  />
                </div>
              </>
            )}

            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={prevStep}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-5 py-3.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/10"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-[0_0_28px_rgba(6,182,212,0.4)] transition-all hover:brightness-110 disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving your card...
                  </>
                ) : (
                  <>
                    Save my card
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>

            <p className="pt-2 text-center text-xs leading-relaxed text-slate-400">
              By creating an account you agree to the terms of service and
              privacy policy. Your first 100 stamps are free, and no bank card is
              needed.
            </p>

            {!useExistingSession && (
              <p className="text-center text-xs text-slate-500">
                Already have an account?{" "}
                <Link href="/login" className="text-cyan-300 underline">
                  Log in here
                </Link>
              </p>
            )}
          </form>
        )}

        {/* Shared Bottom Footer Navigation for Steps 1–8 */}
        {step < 9 && (
          <div className="mt-7 flex items-center justify-between gap-3 border-t border-white/10 pt-5">
            {step > 1 ? (
              <button
                type="button"
                onClick={prevStep}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-5 py-3 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/10"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
            ) : (
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-5 py-3 text-sm font-semibold text-slate-300 transition-colors hover:bg-white/10"
              >
                <ArrowLeft className="h-4 w-4" />
                Home
              </Link>
            )}

            <div className="flex items-center gap-2.5">
              {step === 6 && (
                <button
                  type="button"
                  onClick={() => {
                    setAddress("");
                    nextStep();
                  }}
                  className="rounded-full border border-white/15 bg-white/[0.04] px-4 py-3 text-sm font-semibold text-slate-300 transition-colors hover:bg-white/10"
                >
                  Skip this →
                </button>
              )}

              <button
                type="button"
                onClick={nextStep}
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400 px-6 py-3 text-sm font-bold text-slate-950 shadow-[0_0_24px_rgba(6,182,212,0.35)] transition-all hover:brightness-110"
              >
                {step === 8 ? "Make my card →" : "Next →"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
