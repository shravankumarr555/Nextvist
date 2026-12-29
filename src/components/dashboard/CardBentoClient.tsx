"use client";

import { useState, useSyncExternalStore, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  Palette,
  PartyPopper,
  Pencil,
  Plus,
  Upload,
  X,
} from "lucide-react";
import type { LoyaltyProgram, Merchant } from "@/types/loyalty";
import { BRAND_COLOR_PRESETS, normalizeHex } from "@/lib/colors";
import { CATEGORY_PRESETS } from "@/lib/onboarding-presets";
import { WalletWizardPreview } from "@/components/OnboardingPreviews";

interface CardBentoClientProps {
  initialMerchant: Merchant;
  initialProgram: LoyaltyProgram;
  programs?: LoyaltyProgram[];
  programPassCounts?: Record<string, number>;
  memberCount: number;
  categoryLabel: string;
  initialCelebrationMessage: string;
  lanOrigin: string | null;
}

export function CardBentoClient({
  initialMerchant,
  initialProgram,
  programs = [],
  programPassCounts = {},
  memberCount,
  categoryLabel,
  initialCelebrationMessage,
  lanOrigin,
}: CardBentoClientProps) {
  const router = useRouter();

  const [merchant, setMerchant] = useState<Merchant>(initialMerchant);
  const [program, setProgram] = useState<LoyaltyProgram>(initialProgram);
  const [isSwitchingCard, setIsSwitchingCard] = useState(false);

  const cardList = programs.length > 0 ? programs : [program];

  async function handleSelectProgram(targetProgram: LoyaltyProgram) {
    if (targetProgram.id === program.id || isSwitchingCard) return;
    setIsSwitchingCard(true);
    try {
      const res = await fetch("/api/programs/active", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ programId: targetProgram.id }),
      });
      if (!res.ok) {
        throw new Error("Could not switch card.");
      }
      setProgram(targetProgram);
      setDraftStamps(targetProgram.stamps_required);
      setDraftReward(targetProgram.reward_title);
      router.refresh();
    } catch (err) {
      flash(err instanceof Error ? err.message : "Could not switch card.");
    } finally {
      setIsSwitchingCard(false);
    }
  }
  const [celebrationMessage, setCelebrationMessage] = useState(
    initialCelebrationMessage || "Lena, you did it!"
  );

  const [isSavingColor, setIsSavingColor] = useState(false);
  const [isSavingReward, setIsSavingReward] = useState(false);
  const [isSavingCelebration, setIsSavingCelebration] = useState(false);

  const [showRewardModal, setShowRewardModal] = useState(false);
  const [draftStamps, setDraftStamps] = useState(initialProgram.stamps_required);
  const [draftReward, setDraftReward] = useState(initialProgram.reward_title);

  const [showCelebrationModal, setShowCelebrationModal] = useState(false);
  const [draftCelebration, setDraftCelebration] = useState(
    initialCelebrationMessage || "Lena, you did it!"
  );

  const [copiedJoin, setCopiedJoin] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => ""
  );
  const isLocal = origin.includes("localhost") || origin.includes("127.0.0.1");
  const baseUrl = (isLocal && lanOrigin ? lanOrigin : origin).replace(/\/+$/, "");
  const joinPath = `/join/${program.id}`;
  const joinUrl = baseUrl ? `${baseUrl}${joinPath}` : joinPath;

  const matchedCategory =
    CATEGORY_PRESETS.find((c) => c.label === categoryLabel) ??
    CATEGORY_PRESETS[0];

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }

  async function saveProgramPatch(opts: {
    brandColor?: string;
    logoFile?: File | null;
    stampsRequired?: number;
    rewardTitle?: string;
  }) {
    const formData = new FormData();
    formData.append("shopName", merchant.shop_name);
    formData.append(
      "brandColor",
      normalizeHex(opts.brandColor ?? merchant.brand_color)
    );
    formData.append(
      "stampsRequired",
      String(opts.stampsRequired ?? program.stamps_required)
    );
    formData.append("rewardTitle", opts.rewardTitle ?? program.reward_title);
    if (opts.logoFile) {
      formData.append("logo", opts.logoFile);
    }

    const res = await fetch(`/api/programs/${program.id}`, {
      method: "PATCH",
      body: formData,
    });
    const data = (await res.json()) as {
      error?: string;
      merchant?: Merchant;
      program?: LoyaltyProgram;
    };
    if (!res.ok || !data.merchant || !data.program) {
      throw new Error(data.error || "Update failed.");
    }
    setMerchant(data.merchant);
    setProgram(data.program);
    router.refresh();
  }

  async function handleColorPick(hex: string) {
    const normalized = normalizeHex(hex);
    setMerchant((prev) => ({ ...prev, brand_color: normalized }));
    setIsSavingColor(true);
    try {
      await saveProgramPatch({ brandColor: normalized });
      flash("Card colour saved");
    } catch (err) {
      flash(err instanceof Error ? err.message : "Could not save colour.");
    } finally {
      setIsSavingColor(false);
    }
  }

  async function handleLogoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      flash("Logo must be under 4 MB.");
      return;
    }
    setIsSavingColor(true);
    try {
      await saveProgramPatch({ logoFile: file });
      flash("Logo uploaded and synced");
    } catch (err) {
      flash(err instanceof Error ? err.message : "Logo upload failed.");
    } finally {
      setIsSavingColor(false);
    }
  }

  async function handleSaveReward(e: FormEvent) {
    e.preventDefault();
    setIsSavingReward(true);
    try {
      await saveProgramPatch({
        stampsRequired: draftStamps,
        rewardTitle: draftReward.trim() || program.reward_title,
      });
      setShowRewardModal(false);
      flash("Reward settings updated");
    } catch (err) {
      flash(err instanceof Error ? err.message : "Failed to update reward.");
    } finally {
      setIsSavingReward(false);
    }
  }

  async function handleSaveCelebration(e: FormEvent) {
    e.preventDefault();
    setIsSavingCelebration(true);
    try {
      const res = await fetch("/api/merchants/metadata", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          celebrationMessage: draftCelebration.trim() || "You did it!",
        }),
      });
      if (!res.ok) throw new Error("Failed to save message.");
      setCelebrationMessage(draftCelebration.trim() || "You did it!");
      setShowCelebrationModal(false);
      flash("Celebration message saved");
    } catch (err) {
      flash(err instanceof Error ? err.message : "Could not save message.");
    } finally {
      setIsSavingCelebration(false);
    }
  }

  async function handleCopyJoinUrl() {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopiedJoin(true);
      setTimeout(() => setCopiedJoin(false), 2000);
    } catch {
      // Ignore
    }
  }

  return (
    <div className="space-y-5">
      {toast && (
        <div className="fixed right-4 top-20 z-50 rounded-full bg-[#111827] px-4 py-2 text-xs font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}

      {/* Multi-Card Header & Create New Card Bar */}
      <div className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-5 text-[#111827] shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#4B5563]">
              Your loyalty cards
            </p>
            <h1 className="mt-0.5 text-lg font-extrabold tracking-tight text-[#111827]">
              {cardList.length === 1
                ? "1 active card"
                : `${cardList.length} active cards`}
            </h1>
          </div>

          <Link
            href="/start?new=1"
            className="btn-3d-gold inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-extrabold"
          >
            <Plus className="h-4 w-4 stroke-[2.6]" />
            Create new card
          </Link>
        </div>

        {cardList.length > 1 && (
          <div className="mt-4 flex gap-2.5 overflow-x-auto pb-1">
            {cardList.map((item, idx) => {
              const isSelected = item.id === program.id;
              const passCount = programPassCounts[item.id] ?? 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void handleSelectProgram(item)}
                  disabled={isSwitchingCard}
                  className={`flex min-w-[180px] shrink-0 flex-col items-start rounded-2xl border px-3.5 py-2.5 text-left transition-all ${
                    isSelected
                      ? "border-[#0F766E] bg-[#F0FDFA] text-[#111827] shadow-xs"
                      : "border-[#E5E7EB] bg-[#F8F9FA] text-[#111827] hover:border-[#0F766E]/40"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider ${
                        isSelected ? "text-[#0F766E]" : "text-[#4B5563]"
                      }`}
                    >
                      Card #{cardList.length - idx}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        isSelected
                          ? "bg-[#0F766E] text-white"
                          : "bg-[#FFFFFF] border border-[#E5E7EB] text-[#4B5563]"
                      }`}
                    >
                      {passCount} {passCount === 1 ? "member" : "members"}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-1 text-sm font-bold text-[#111827]">
                    {item.reward_title}
                  </p>
                  <p className="text-xs text-[#4B5563]">
                    {item.stamps_required} stamps required
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Hero Card Preview Panel */}
      <div className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-6 text-center shadow-xs sm:p-8">
        <WalletWizardPreview
          shopName={merchant.shop_name}
          brandColor={merchant.brand_color}
          accentColor={matchedCategory.accentColor}
          logoUrl={merchant.logo_url}
          icon={matchedCategory.icon}
          stampsRequired={program.stamps_required}
          rewardTitle={program.reward_title}
          memberName="Ana Silva"
          previewStamps={0}
        />

        <p className="mt-5 text-sm font-medium text-[#4B5563]">
          {(programPassCounts[program.id] ?? memberCount) === 0
            ? "Nobody has it yet. Put the code by the till."
            : `${programPassCounts[program.id] ?? memberCount} wallet member${
                (programPassCounts[program.id] ?? memberCount) === 1 ? "" : "s"
              } carrying your card.`}
        </p>
      </div>

      {/* 2x2 Bento Edit Tiles */}
      <div className="grid gap-4 sm:grid-cols-2">
        {/* 1. Change your card */}
        <div className="flex flex-col justify-between rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-5 shadow-xs">
          <div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
                <Palette className="h-3.5 w-3.5 text-[#0F766E]" />
                Change your card
              </span>
              {isSavingColor && (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0F766E]" />
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {BRAND_COLOR_PRESETS.map((preset) => {
                const active =
                  normalizeHex(merchant.brand_color) ===
                  normalizeHex(preset.hex);
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    onClick={() => void handleColorPick(preset.hex)}
                    title={preset.name}
                    className={`h-8 w-8 rounded-full border border-[#E5E7EB] transition-transform hover:scale-105 ${
                      active ? "ring-2 ring-[#0F766E] ring-offset-2" : ""
                    }`}
                    style={{ backgroundColor: preset.hex }}
                  />
                );
              })}

              <label className="flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F8F9FA] px-2.5 py-1 font-mono text-[11px] font-medium text-[#111827]">
                <input
                  type="color"
                  value={normalizeHex(merchant.brand_color)}
                  onChange={(e) => void handleColorPick(e.target.value)}
                  className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                />
                {normalizeHex(merchant.brand_color)}
              </label>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-[#E5E7EB] pt-3">
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:text-[#115E59]">
              <Upload className="h-3.5 w-3.5" />
              {merchant.logo_url ? "Change shop logo" : "Upload shop logo"}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={(e) => void handleLogoUpload(e)}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        {/* 2. What they earn */}
        <button
          type="button"
          onClick={() => {
            setDraftStamps(program.stamps_required);
            setDraftReward(program.reward_title);
            setShowRewardModal(true);
          }}
          className="flex flex-col justify-between rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-5 text-left shadow-xs transition-colors hover:border-[#0F766E]/40 hover:bg-[#F0FDFA]/40"
        >
          <div className="flex w-full items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
              What they earn
            </span>
            <Pencil className="h-3.5 w-3.5 text-[#4B5563]" />
          </div>

          <div className="mt-4">
            <p className="font-mono text-4xl font-extrabold tracking-tight text-[#111827]">
              {program.stamps_required}
            </p>
            <p className="mt-1 text-sm font-medium text-[#4B5563]">
              stamps, then{" "}
              <span className="font-semibold text-[#111827]">
                {program.reward_title.toLowerCase()}
              </span>
            </p>
          </div>

          <p className="mt-4 text-xs font-semibold text-[#0F766E]">
            Tap to edit count or reward
          </p>
        </button>

        {/* 3. When it is full */}
        <button
          type="button"
          onClick={() => {
            setDraftCelebration(celebrationMessage);
            setShowCelebrationModal(true);
          }}
          className="flex flex-col justify-between rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-5 text-left shadow-xs transition-colors hover:border-[#0F766E]/40 hover:bg-[#F0FDFA]/40"
        >
          <div className="flex w-full items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
              <PartyPopper className="h-3.5 w-3.5 text-[#0F766E]" />
              When it is full
            </span>
            <Pencil className="h-3.5 w-3.5 text-[#4B5563]" />
          </div>

          <p className="mt-4 text-lg font-bold tracking-tight text-[#111827]">
            &ldquo;{celebrationMessage}&rdquo;
          </p>

          <p className="mt-4 text-xs font-semibold text-[#0F766E]">
            Tap to edit celebration message
          </p>
        </button>

        {/* 4. The page they join on */}
        <div className="flex flex-col justify-between rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
              The page they join on
            </span>
            <Link
              href={joinPath}
              target="_blank"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:text-[#115E59]"
            >
              Open
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>

          <p className="mt-3 break-all rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] px-3 py-2.5 font-mono text-xs text-[#4B5563]">
            {joinUrl}
          </p>

          <button
            type="button"
            onClick={() => void handleCopyJoinUrl()}
            className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F8F9FA] py-2 text-xs font-semibold text-[#111827] hover:bg-[#F0FDFA] hover:text-[#0F766E]"
          >
            {copiedJoin ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#059669]" />
                Copied join link
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy join link
              </>
            )}
          </button>
        </div>
      </div>

      {/* 5. Full-Width Print the code Tile */}
      <Link
        href="/dashboard/posters"
        className="flex items-center justify-between gap-4 rounded-3xl border border-[#0F766E]/25 bg-gradient-to-br from-[#0F766E] to-[#115E59] p-5 text-white shadow-md transition-all hover:brightness-105"
      >
        <div className="flex items-center gap-4">
          <div className="rounded-2xl bg-[#FFFFFF] p-2.5 shadow-2xs">
            <QRCodeSVG value={joinUrl} size={64} bgColor="#FFFFFF" fgColor="#111827" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-white/85">
              Print the code
            </p>
            <h2 className="mt-0.5 text-base font-bold text-white">
              Posters &amp; Instagram story kit
            </h2>
            <p className="mt-0.5 text-xs text-white/80">
              Print A4, A5, or Table tent QR posters for your counter.
            </p>
          </div>
        </div>

        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#0F766E]">
          <ArrowRight className="h-4 w-4" />
        </span>
      </Link>

      {/* Reward Editor Modal */}
      {showRewardModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-xs sm:items-center">
          <div className="w-full max-w-md rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#111827]">
                What they earn
              </h3>
              <button
                type="button"
                onClick={() => setShowRewardModal(false)}
                className="rounded-full p-1 text-[#4B5563] hover:bg-[#F8F9FA]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveReward(e)} className="mt-5 space-y-4">
              <div>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
                    Stamps required
                  </label>
                  <span className="font-mono text-sm font-bold text-[#0F766E]">
                    {draftStamps}
                  </span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={20}
                  value={draftStamps}
                  onChange={(e) => setDraftStamps(Number(e.target.value))}
                  className="mt-2 w-full accent-[#0F766E]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
                  Reward title
                </label>
                <input
                  type="text"
                  required
                  value={draftReward}
                  onChange={(e) => setDraftReward(e.target.value)}
                  className="mt-1.5 w-full rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] px-4 py-3 text-sm font-medium text-[#111827] outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15"
                />
              </div>

              <button
                type="submit"
                disabled={isSavingReward}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0F766E] py-3.5 text-sm font-semibold text-white hover:bg-[#115E59] disabled:opacity-60"
              >
                {isSavingReward && <Loader2 className="h-4 w-4 animate-spin" />}
                Save reward
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Celebration Message Modal */}
      {showCelebrationModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-xs sm:items-center">
          <div className="w-full max-w-md rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#111827]">
                When it is full
              </h3>
              <button
                type="button"
                onClick={() => setShowCelebrationModal(false)}
                className="rounded-full p-1 text-[#4B5563] hover:bg-[#F8F9FA]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleSaveCelebration(e)}
              className="mt-5 space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
                  Celebration message
                </label>
                <input
                  type="text"
                  required
                  value={draftCelebration}
                  onChange={(e) => setDraftCelebration(e.target.value)}
                  placeholder="Lena, you did it!"
                  className="mt-1.5 w-full rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] px-4 py-3 text-sm font-medium text-[#111827] outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15"
                />
              </div>

              <button
                type="submit"
                disabled={isSavingCelebration}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0F766E] py-3.5 text-sm font-semibold text-white hover:bg-[#115E59] disabled:opacity-60"
              >
                {isSavingCelebration && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                Save message
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
