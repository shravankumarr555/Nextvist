"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Gift,
  Loader2,
  LogOut,
  Plus,
  Printer,
  RefreshCw,
  ScanLine,
  Settings2,
  Sparkles,
  Upload,
  Users,
} from "lucide-react";
import type { CustomerPass, LoyaltyProgram, Merchant } from "@/types/loyalty";
import { BRAND_COLOR_PRESETS, getMemberCode, normalizeHex } from "@/lib/colors";
import { createClient } from "@/lib/supabase/client";
import { WalletPassMockup } from "./WalletPassMockup";

interface MerchantDashboardClientProps {
  initialMerchant: Merchant;
  initialProgram: LoyaltyProgram;
  initialPasses: CustomerPass[];
  initialPassRedemptions: Record<string, number>;
  userEmail: string;
  lanOrigin: string | null;
}

export function MerchantDashboardClient({
  initialMerchant,
  initialProgram,
  initialPasses,
  initialPassRedemptions,
  userEmail,
  lanOrigin,
}: MerchantDashboardClientProps) {
  const router = useRouter();
  const qrContainerRef = useRef<HTMLDivElement>(null);

  const [merchant, setMerchant] = useState<Merchant>(initialMerchant);
  const [program, setProgram] = useState<LoyaltyProgram>(initialProgram);
  const [passes, setPasses] = useState<CustomerPass[]>(initialPasses);
  const [passRedemptions, setPassRedemptions] = useState<Record<string, number>>(
    initialPassRedemptions
  );
  const [isRefreshingPasses, setIsRefreshingPasses] = useState(false);
  const [mutatingPassId, setMutatingPassId] = useState<string | null>(null);

  // Quick edit form state
  const [shopName, setShopName] = useState(initialMerchant.shop_name);
  const [brandColor, setBrandColor] = useState(initialMerchant.brand_color);
  const [stampsRequired, setStampsRequired] = useState(
    initialProgram.stamps_required
  );
  const [rewardTitle, setRewardTitle] = useState(initialProgram.reward_title);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(
    initialMerchant.logo_url
  );
  const [removeLogo, setRemoveLogo] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [customBaseUrl, setCustomBaseUrl] = useState("");
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => ""
  );

  const isLocalhostOrigin =
    origin.includes("localhost") || origin.includes("127.0.0.1");
  const effectiveBaseUrl = (
    customBaseUrl.trim() ||
    (isLocalhostOrigin && lanOrigin ? lanOrigin : origin)
  ).replace(/\/+$/, "");

  const joinPath = `/join/${program.id}`;
  const joinUrl = effectiveBaseUrl ? `${effectiveBaseUrl}${joinPath}` : joinPath;

  const totalCustomers = passes.length;
  const activeStamps = passes.reduce(
    (sum, item) => sum + (item.current_stamps || 0),
    0
  );
  const totalRewardsRedeemed = passes.reduce(
    (sum, item) => sum + (passRedemptions[item.id] ?? 0),
    0
  );
  const totalRedeemedStamps = totalRewardsRedeemed * program.stamps_required;
  const totalStampsIssued = activeStamps + totalRedeemedStamps;
  const readyToRedeemCount = passes.filter(
    (item) => item.current_stamps >= program.stamps_required
  ).length;

  const refreshPasses = useCallback(async () => {
    setIsRefreshingPasses(true);
    try {
      const res = await fetch(`/api/programs/${program.id}/passes`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        passes?: CustomerPass[];
        passRedemptions?: Record<string, number>;
      };
      if (data.passes) {
        setPasses(data.passes);
      }
      if (data.passRedemptions) {
        setPassRedemptions(data.passRedemptions);
      }
    } finally {
      setIsRefreshingPasses(false);
    }
  }, [program.id]);

  useEffect(() => {
    let cancelled = false;

    const loadLatest = () => {
      fetch(`/api/programs/${program.id}/passes`, { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then(
          (
            data: {
              passes?: CustomerPass[];
              passRedemptions?: Record<string, number>;
            } | null
          ) => {
            if (cancelled || !data) return;
            if (data.passes) setPasses(data.passes);
            if (data.passRedemptions) setPassRedemptions(data.passRedemptions);
          }
        )
        .catch(() => {});
    };

    loadLatest();

    const onFocus = () => loadLatest();
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        loadLatest();
      }
    };

    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [program.id]);

  async function handleQuickPassAction(
    passId: string,
    action: "stamp" | "redeem"
  ) {
    setMutatingPassId(passId);
    try {
      const res = await fetch(`/api/passes/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passId }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        pass?: CustomerPass;
        redeemedCount?: number;
      };
      if (data.pass) {
        setPasses((prev) =>
          prev.map((item) => (item.id === passId ? data.pass! : item))
        );
      }
      if (typeof data.redeemedCount === "number") {
        setPassRedemptions((prev) => ({
          ...prev,
          [passId]: data.redeemedCount!,
        }));
      }
    } finally {
      setMutatingPassId(null);
    }
  }

  function handleLogoSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setSaveError("Logo must be under 4 MB.");
      return;
    }
    setSaveError(null);
    setRemoveLogo(false);
    setLogoFile(file);

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setLogoPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    setSaveMessage(null);
    setSaveError(null);

    try {
      const formData = new FormData();
      formData.append("shopName", shopName.trim() || "My Shop");
      formData.append("brandColor", normalizeHex(brandColor));
      formData.append("stampsRequired", String(stampsRequired));
      formData.append("rewardTitle", rewardTitle.trim() || "Free Coffee");
      formData.append("removeLogo", String(removeLogo));
      if (logoFile) {
        formData.append("logo", logoFile);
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
        throw new Error(data.error || "Failed to update settings.");
      }

      setMerchant(data.merchant);
      setProgram(data.program);
      setLogoFile(null);
      setLogoPreview(data.merchant.logo_url);
      setRemoveLogo(false);
      setSaveMessage("Settings saved and synced to your card.");
      router.refresh();
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Could not save settings."
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  }

  function handleDownloadQrPng() {
    const svg = qrContainerRef.current?.querySelector("svg");
    if (!svg) return;

    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svg);
    const svgBlob = new Blob([svgStr], {
      type: "image/svg+xml;charset=utf-8",
    });
    const url = URL.createObjectURL(svgBlob);

    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const size = 900;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, 75, 75, size - 150, size - 150);

      const pngUrl = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.href = pngUrl;
      link.download = `${merchant.shop_name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")}-enrollment-qr.png`;
      link.click();
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="space-y-8">
      {/* Top Bar */}
      <div className="no-print flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#4B5563]">
            Merchant Dashboard · {userEmail}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
            {merchant.shop_name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/scan"
            className="inline-flex items-center gap-2 rounded-full bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#115E59]"
          >
            <ScanLine className="h-4 w-4" />
            Open Staff Scanner
          </Link>

          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#FFFFFF] px-4 py-2.5 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F8F9FA]"
          >
            <LogOut className="h-4 w-4" />
            Log out
          </button>
        </div>
      </div>

      {/* Metrics */}
      <div className="no-print grid gap-4 sm:grid-cols-3">
        <div className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-5 shadow-xs">
          <div className="flex items-center justify-between text-[#4B5563]">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Customers enrolled
            </span>
            <Users className="h-4 w-4 text-[#0F766E]" />
          </div>
          <p className="mt-3 font-mono text-3xl font-bold text-[#111827]">
            {totalCustomers}
          </p>
        </div>

        <div className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-5 shadow-xs">
          <div className="flex items-center justify-between text-[#4B5563]">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Total stamps issued
            </span>
            <Sparkles className="h-4 w-4 text-[#0F766E]" />
          </div>
          <p className="mt-3 font-mono text-3xl font-bold text-[#111827]">
            {totalStampsIssued}
          </p>
          <p className="mt-1 text-xs text-[#4B5563]">
            {activeStamps} active · {totalRedeemedStamps} redeemed
          </p>
        </div>

        <div className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-5 shadow-xs">
          <div className="flex items-center justify-between text-[#4B5563]">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Rewards redeemed
            </span>
            <Gift className="h-4 w-4 text-[#0F766E]" />
          </div>
          <p className="mt-3 font-mono text-3xl font-bold text-[#111827]">
            {totalRewardsRedeemed}
          </p>
          <p className="mt-1 text-xs text-[#4B5563]">
            {readyToRedeemCount} ready to redeem now
          </p>
        </div>
      </div>

      {/* Main Grid: Live Card + Enrollment QR + Quick Edit */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Live Card Preview & Counter QR */}
        <div className="space-y-6 lg:col-span-5">
          {/* Printable Enrollment QR Poster */}
          <div className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-6 shadow-xs">
            <div className="no-print flex items-center justify-between">
              <h2 className="text-base font-bold tracking-tight text-[#111827]">
                Customer Enrollment QR
              </h2>
              <Link
                href={joinPath}
                target="_blank"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:text-[#115E59]"
              >
                Open join page
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-4 flex flex-col items-center rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] p-6 text-center">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#4B5563]">
                Scan to join {merchant.shop_name}
              </p>
              <p className="mt-1 text-sm font-semibold text-[#111827]">
                Collect {program.stamps_required} stamps → {program.reward_title}
              </p>

              <div
                ref={qrContainerRef}
                className="mt-4 rounded-2xl bg-[#FFFFFF] p-4 shadow-xs ring-1 ring-[#E5E7EB]"
              >
                <QRCodeSVG
                  value={joinUrl}
                  size={180}
                  level="M"
                  bgColor="#FFFFFF"
                  fgColor="#111827"
                />
              </div>

              <p className="mt-3 max-w-full truncate font-mono text-[11px] text-[#4B5563]">
                {joinUrl}
              </p>
            </div>

            <div className="no-print mt-3 rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] p-3 text-left">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#111827]">
                  Mobile QR host URL
                </span>
                {lanOrigin && (
                  <button
                    type="button"
                    onClick={() => setCustomBaseUrl(lanOrigin)}
                    className="text-[11px] font-semibold text-[#0F766E] underline hover:text-[#115E59]"
                  >
                    Use Wi-Fi IP ({lanOrigin.replace("http://", "")})
                  </button>
                )}
              </div>
              <input
                type="url"
                value={customBaseUrl || effectiveBaseUrl}
                onChange={(e) => setCustomBaseUrl(e.target.value)}
                placeholder={lanOrigin || "https://your-domain.com"}
                className="mt-1.5 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFFFF] px-3 py-1.5 font-mono text-xs text-[#111827] outline-none focus:border-[#0F766E]"
              />
              <p className="mt-1.5 text-[11px] text-[#4B5563]">
                Phone must be on the same Wi-Fi (or use a public HTTPS tunnel URL like ngrok).
              </p>
            </div>

            <div className="no-print mt-4 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleDownloadQrPng}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#111827] transition-colors hover:bg-[#F0FDFA] hover:text-[#0F766E]"
              >
                <Download className="h-3.5 w-3.5" />
                PNG
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#111827] transition-colors hover:bg-[#F0FDFA] hover:text-[#0F766E]"
              >
                <Printer className="h-3.5 w-3.5" />
                Print
              </button>
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#111827] transition-colors hover:bg-[#F0FDFA] hover:text-[#0F766E]"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#059669]" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy URL
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Live Pass Preview */}
          <div className="no-print rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-6 shadow-xs">
            <h2 className="mb-4 text-base font-bold tracking-tight text-[#111827]">
              Live Loyalty Card
            </h2>
            <div className="mx-auto max-w-[320px]">
              <WalletPassMockup
                shopName={shopName}
                brandColor={brandColor}
                logoUrl={logoPreview}
                stampsRequired={stampsRequired}
                currentStamps={Math.min(3, stampsRequired)}
                rewardTitle={rewardTitle}
                memberName="NextVisit Member"
                memberCode="Q7K2ZD"
              />
            </div>
          </div>
        </div>

        {/* Right Column: Quick Edit + Customers */}
        <div className="no-print space-y-6 lg:col-span-7">
          {/* Quick Edit Form */}
          <form
            onSubmit={handleSaveSettings}
            className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-6 shadow-xs"
          >
            <div className="flex items-center gap-2">
              <Settings2 className="h-4 w-4 text-[#0F766E]" />
              <h2 className="text-base font-bold tracking-tight text-[#111827]">
                Quick-Edit Card Settings
              </h2>
            </div>

            {saveError && (
              <div className="mt-4 rounded-2xl border border-[#DC2626]/20 bg-red-50 px-4 py-2.5 text-xs text-[#DC2626]">
                {saveError}
              </div>
            )}
            {saveMessage && (
              <div className="mt-4 rounded-2xl border border-[#059669]/20 bg-emerald-50 px-4 py-2.5 text-xs text-[#059669]">
                {saveMessage}
              </div>
            )}

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
                  Shop name
                </label>
                <input
                  type="text"
                  required
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  className="mt-1.5 w-full rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] px-3.5 py-2.5 text-sm font-medium text-[#111827] outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
                  Reward title
                </label>
                <input
                  type="text"
                  required
                  value={rewardTitle}
                  onChange={(e) => setRewardTitle(e.target.value)}
                  className="mt-1.5 w-full rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] px-3.5 py-2.5 text-sm font-medium text-[#111827] outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
                  Stamps required
                </label>
                <input
                  type="number"
                  min={2}
                  max={20}
                  value={stampsRequired}
                  onChange={(e) =>
                    setStampsRequired(
                      Math.max(2, Math.min(20, Number(e.target.value) || 8))
                    )
                  }
                  className="mt-1.5 w-full rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] px-3.5 py-2.5 font-mono text-sm font-semibold text-[#111827] outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
                  Shop logo
                </label>
                <div className="mt-1.5 flex items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] px-3.5 py-2.5 text-xs font-semibold text-[#111827] hover:bg-[#F0FDFA] hover:text-[#0F766E]">
                    <Upload className="h-3.5 w-3.5" />
                    {logoFile ? logoFile.name : "Change logo"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      onChange={handleLogoSelect}
                      className="sr-only"
                    />
                  </label>
                  {logoPreview && (
                    <button
                      type="button"
                      onClick={() => {
                        setLogoFile(null);
                        setLogoPreview(null);
                        setRemoveLogo(true);
                      }}
                      className="text-xs font-medium text-[#4B5563] hover:text-[#111827]"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-4">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
                Brand color
              </label>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {BRAND_COLOR_PRESETS.map((preset) => (
                  <button
                    key={preset.hex}
                    type="button"
                    onClick={() => setBrandColor(preset.hex)}
                    className={`h-7 w-7 rounded-full border border-[#E5E7EB] transition-transform hover:scale-105 ${
                      normalizeHex(brandColor) === normalizeHex(preset.hex)
                        ? "ring-2 ring-[#0F766E] ring-offset-2"
                        : ""
                    }`}
                    style={{ backgroundColor: preset.hex }}
                    title={preset.name}
                  />
                ))}
                <label className="ml-1 flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F8F9FA] px-2.5 py-1 font-mono text-xs text-[#111827]">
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

            <div className="mt-5 flex justify-end">
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 rounded-full bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#115E59] disabled:opacity-60"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save changes"
                )}
              </button>
            </div>
          </form>

          {/* Enrolled Customers List */}
          <div className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-6 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold tracking-tight text-[#111827]">
                Enrolled Customers
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void refreshPasses()}
                  disabled={isRefreshingPasses}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E5E7EB] px-2.5 py-1 text-xs font-semibold text-[#4B5563] transition-colors hover:bg-[#F8F9FA] hover:text-[#111827]"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${isRefreshingPasses ? "animate-spin" : ""}`}
                  />
                  Refresh
                </button>
                <span className="rounded-full border border-[#E5E7EB] bg-[#F8F9FA] px-2.5 py-1 font-mono text-xs font-semibold text-[#4B5563]">
                  {passes.length} total
                </span>
              </div>
            </div>

            {passes.length === 0 ? (
              <div className="mt-5 rounded-2xl border border-dashed border-[#E5E7EB] bg-[#F8F9FA] p-8 text-center">
                <p className="text-sm font-semibold text-[#111827]">
                  No customers enrolled yet
                </p>
                <p className="mt-1 text-xs text-[#4B5563]">
                  Share or scan your Enrollment QR code above to issue your first
                  digital pass.
                </p>
              </div>
            ) : (
              <div className="mt-4 divide-y divide-[#E5E7EB]">
                {passes.map((pass) => {
                  const code = getMemberCode(pass.id);
                  const ready = pass.current_stamps >= program.stamps_required;
                  const redeemedCount = passRedemptions[pass.id] ?? 0;
                  const redeemedStamps = redeemedCount * program.stamps_required;
                  const isUpdatingThis = mutatingPassId === pass.id;

                  return (
                    <div
                      key={pass.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-[#111827]">
                            {pass.customer_name}
                          </p>
                          <span className="rounded-md bg-[#F0FDFA] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#0F766E]">
                            {code}
                          </span>
                          {ready && (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-[#059669]">
                              Reward ready
                            </span>
                          )}
                          {redeemedCount > 0 && (
                            <span className="rounded-full bg-[#0F766E] px-2 py-0.5 text-[11px] font-semibold text-white">
                              {redeemedCount} redeemed · {redeemedStamps} stamps
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-[#4B5563]">
                          {pass.customer_phone}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="mr-1 font-mono text-sm font-bold text-[#111827]">
                          {pass.current_stamps}/{program.stamps_required}
                        </span>
                        <button
                          type="button"
                          disabled={isUpdatingThis}
                          onClick={() => void handleQuickPassAction(pass.id, "stamp")}
                          className="inline-flex items-center gap-1 rounded-full bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#115E59] disabled:opacity-60"
                        >
                          <Plus className="h-3 w-3" />
                          +1
                        </button>
                        {ready && (
                          <button
                            type="button"
                            disabled={isUpdatingThis}
                            onClick={() => void handleQuickPassAction(pass.id, "redeem")}
                            className="inline-flex items-center gap-1 rounded-full bg-[#059669] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
                          >
                            <Gift className="h-3 w-3" />
                            Redeem
                          </button>
                        )}
                        <Link
                          href={`/scan?q=${encodeURIComponent(pass.id)}`}
                          className="rounded-full border border-[#E5E7EB] px-3 py-1.5 text-xs font-semibold text-[#111827] transition-colors hover:bg-[#F0FDFA] hover:text-[#0F766E]"
                        >
                          Scanner
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
