"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  Cake,
  CalendarClock,
  Check,
  Clock,
  Gift,
  Loader2,
  MapPin,
  Moon,
  Save,
  Send,
  Sparkles,
  UserX,
} from "lucide-react";
import type {
  AudienceSegment,
  MessageCampaign,
  MessagingSettings,
} from "@/lib/merchant-data";
import type { StoreLocation } from "@/lib/multistore";
import type { CustomerPass, LoyaltyProgram, Merchant } from "@/types/loyalty";
import { getContrastTextColor, normalizeHex } from "@/lib/colors";

interface MessagesClientProps {
  merchant: Merchant;
  program: LoyaltyProgram;
  passes: CustomerPass[];
  locations?: StoreLocation[];
  activeLocationId?: string | null;
  initialSettings: MessagingSettings;
  initialCampaigns: MessageCampaign[];
  mockWalletMode?: boolean;
  googleWalletDirectConfigured?: boolean;
}

const TWENTY_ONE_DAYS_MS = 21 * 24 * 60 * 60 * 1000;

const QUICK_FILL_CHIPS = [
  {
    label: "Rainy day",
    text: "Rainy day treat! Come in today for double warmth — your loyalty card is waiting.",
  },
  {
    label: "Something new",
    text: "Something new just dropped on our counter! Show your pass today to try it first.",
  },
  {
    label: "We miss you",
    text: "We miss seeing you! Drop by this week and earn your next stamp faster.",
  },
];

const QUIET_HOURS_OPTIONS = [
  { value: "19:00", label: "7 pm" },
  { value: "20:00", label: "8 pm" },
  { value: "21:00", label: "9 pm" },
  { value: "22:00", label: "10 pm" },
  { value: "23:00", label: "11 pm" },
];

const QUIET_UNTIL_OPTIONS = [
  { value: "07:00", label: "7 am" },
  { value: "08:00", label: "8 am" },
  { value: "09:00", label: "9 am" },
  { value: "10:00", label: "10 am" },
  { value: "11:00", label: "11 am" },
];

export function MessagesClient({
  merchant,
  program,
  passes,
  locations = [],
  activeLocationId = null,
  initialSettings,
  initialCampaigns,
  mockWalletMode = true,
  googleWalletDirectConfigured = false,
}: MessagesClientProps) {
  const router = useRouter();
  const [segment, setSegment] = useState<AudienceSegment>("everyone");
  const effectiveLocationId =
    locations.length === 1 ? locations[0].id : activeLocationId;
  const [switchingBranch, setSwitchingBranch] = useState(false);
  const [message, setMessage] = useState("");
  const [addOffer, setAddOffer] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);
  const [scheduledFor, setScheduledFor] = useState("");

  const [settings, setSettings] = useState<MessagingSettings>(initialSettings);
  const [campaigns, setCampaigns] =
    useState<MessageCampaign[]>(initialCampaigns);

  const [isSending, setIsSending] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deliveryWarning, setDeliveryWarning] = useState<string | null>(null);

  const storageKey = `nextvisit_messages_${program.id}`;
  const brandBg = normalizeHex(merchant.brand_color, "#0F766E");
  const brandFg = getContrastTextColor(brandBg);

  const cachedMessagesRaw = useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return localStorage.getItem(storageKey);
      } catch {
        return null;
      }
    },
    () => null
  );

  const cachedCampaignsFallback = useMemo(() => {
    if (!cachedMessagesRaw || campaigns.length > 0) return campaigns;
    try {
      const parsed = JSON.parse(cachedMessagesRaw) as {
        campaigns?: MessageCampaign[];
      };
      return Array.isArray(parsed.campaigns) ? parsed.campaigns : campaigns;
    } catch {
      return campaigns;
    }
  }, [cachedMessagesRaw, campaigns]);

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }

  function persistLocal(
    nextSettings: MessagingSettings,
    nextCampaigns: MessageCampaign[]
  ) {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ settings: nextSettings, campaigns: nextCampaigns })
      );
    } catch {
      // Ignore storage errors
    }
  }

  const [mountNow] = useState(() => Date.now());

  const segmentCounts = useMemo(() => {
    const cutoff = mountNow - TWENTY_ONE_DAYS_MS;
    const rewardWaiting = passes.filter(
      (p) => p.current_stamps >= program.stamps_required
    ).length;
    const slippingAway = passes.filter(
      (p) => new Date(p.created_at).getTime() < cutoff
    ).length;
    return {
      everyone: passes.length,
      reward_waiting: rewardWaiting,
      slipping_away: slippingAway,
    };
  }, [passes, program.stamps_required, mountNow]);

  const activeRecipientCount = segmentCounts[segment];

  async function saveAutopilotSettings(next: MessagingSettings) {
    setSettings(next);
    persistLocal(next, campaigns);
    setIsSavingSettings(true);
    try {
      const res = await fetch("/api/merchants/metadata", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messagingSettings: next }),
      });
      if (res.ok) {
        flash("Autopilot settings saved");
      }
    } finally {
      setIsSavingSettings(false);
    }
  }

  async function handleCampaignAction(
    status: "sent" | "scheduled" | "draft"
  ) {
    setErrorMsg(null);
    setDeliveryWarning(null);
    if (!message.trim()) {
      setErrorMsg("Write something worth a visit before sending or saving.");
      return;
    }
    if (status === "scheduled" && !scheduledFor) {
      setShowSchedule(true);
      setErrorMsg("Pick a date and time to schedule this message.");
      return;
    }

    setIsSending(true);
    try {
      const res = await fetch("/api/messages/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: message.trim(),
          segment,
          bonusStampAdded: addOffer,
          status,
          scheduledFor: status === "scheduled" ? scheduledFor : undefined,
          ...(effectiveLocationId ? { locationId: effectiveLocationId } : {}),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        campaign?: MessageCampaign;
        sentCount?: number;
        failedCount?: number;
        mockMode?: boolean;
        deliveryErrors?: Array<{ passId: string; status: number; error: string }>;
        webPush?: {
          configured: boolean;
          totalTargets: number;
          sentCount: number;
          failedCount: number;
        };
      };
      if (!res.ok || !data.campaign) {
        throw new Error(data.error || "Could not process message.");
      }

      const nextCampaigns = [data.campaign, ...campaigns].slice(0, 25);
      setCampaigns(nextCampaigns);
      persistLocal(settings, nextCampaigns);

      if (data.deliveryErrors && data.deliveryErrors.length > 0) {
        const first = data.deliveryErrors[0];
        setDeliveryWarning(
          `${data.failedCount ?? data.deliveryErrors.length} pass push(es) failed (${
            first.status ? `HTTP ${first.status}` : "Error"
          }): ${first.error}`
        );
      }

      if (status === "sent") {
        const webPushSent = data.webPush?.sentCount ?? 0;
        const webPushNote =
          webPushSent > 0
            ? ` + ${webPushSent} Web Push lock-screen alert${
                webPushSent === 1 ? "" : "s"
              }`
            : "";

        flash(
          data.mockMode
            ? webPushSent > 0
              ? `Sent ${webPushSent} Web Push alert${
                  webPushSent === 1 ? "" : "s"
                } (Wallet in mock mode)`
              : `Logged locally in MOCK_WALLET_MODE (${activeRecipientCount} passes)`
            : activeRecipientCount > 0
            ? `Sent to ${data.sentCount ?? 0} of ${activeRecipientCount} wallet passes${webPushNote}`
            : "Campaign logged (0 enrolled passes in segment)"
        );
        setMessage("");
        setAddOffer(false);
      } else if (status === "scheduled") {
        flash("Message scheduled");
        setShowSchedule(false);
        setScheduledFor("");
        setMessage("");
      } else {
        flash("Draft saved");
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setIsSending(false);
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
    <div className="space-y-6">
      {toast && (
        <div className="fixed right-4 top-20 z-50 flex items-center gap-1.5 rounded-full bg-[#111827] px-4 py-2 text-xs font-semibold text-white shadow-lg">
          <Check className="h-3.5 w-3.5 text-[#059669]" />
          {toast}
        </div>
      )}

      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0F766E]/20 bg-[#F0FDFA] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
          <Bell className="h-3 w-3" />
          Lock Screen Messages
        </span>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#111827]">
          Say it on their lock screen
        </h1>
        <p className="mt-1 text-sm text-[#4B5563]">
          Reach Apple Wallet &amp; Google Wallet holders without SMS fees or an
          app download.
        </p>
      </div>

      {mockWalletMode && !googleWalletDirectConfigured && (
        <div className="flex items-start gap-3 rounded-2xl border border-[#D97706]/30 bg-amber-50 p-4 text-xs text-[#111827]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
          <div>
            <p className="font-bold">
              MOCK_WALLET_MODE is currently enabled — live phone lock-screen
              pushes are paused
            </p>
            <p className="mt-1 leading-relaxed text-[#4B5563]">
              Set <code>MOCK_WALLET_MODE=false</code> (with your{" "}
              <code>WALLET_API_KEY</code>) or configure{" "}
              <code>GOOGLE_WALLET_ISSUER_ID</code> + service account credentials
              in Cloudflare / <code>.env.local</code> to send live Android{" "}
              <code>TEXT_AND_NOTIFY</code> notifications. Free browser{" "}
              <strong>Web Push alerts</strong> still deliver to opted-in
              customers whenever VAPID keys are configured.
            </p>
          </div>
        </div>
      )}

      {deliveryWarning && (
        <div className="flex items-start gap-3 rounded-2xl border border-[#DC2626]/25 bg-red-50 p-4 text-xs text-[#DC2626]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
          <div>
            <p className="font-bold">Wallet API Delivery Error</p>
            <p className="mt-1 break-words font-mono text-[11px]">
              {deliveryWarning}
            </p>
          </div>
        </div>
      )}

      {/* Section 1: Broadcast Composer + Live Lock-Screen Preview */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-4 rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-5 shadow-xs sm:p-6 lg:col-span-7">
          {/* Audience Segment Tabs */}
          {locations.length > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] px-3.5 py-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#111827]">
                <MapPin className="h-3.5 w-3.5 text-[#0F766E]" />
                Branch target
              </span>
              <select
                aria-label="Filter broadcast by branch"
                disabled={switchingBranch}
                value={effectiveLocationId ?? ""}
                onChange={(e) => {
                  const nextLoc = e.target.value || null;
                  setSwitchingBranch(true);
                  void fetch("/api/locations/active", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ locationId: nextLoc }),
                  }).finally(() => {
                    setSwitchingBranch(false);
                    router.refresh();
                  });
                }}
                className="rounded-xl border border-[#E5E7EB] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#111827] outline-none"
              >
                <option value="">All Locations</option>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name} ({loc.store_code})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#4B5563]">
              Who should see it
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {[
                {
                  key: "everyone" as const,
                  label: `Everyone (${segmentCounts.everyone})`,
                },
                {
                  key: "reward_waiting" as const,
                  label: `Reward waiting (${segmentCounts.reward_waiting})`,
                },
                {
                  key: "slipping_away" as const,
                  label: `Slipping away (${segmentCounts.slipping_away})`,
                },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setSegment(tab.key)}
                  className={`rounded-full px-3.5 py-2 text-xs font-semibold transition-colors ${
                    segment === tab.key
                      ? "bg-[#0F766E] text-white"
                      : "border border-[#E5E7EB] bg-[#F8F9FA] text-[#4B5563] hover:bg-[#F0FDFA] hover:text-[#0F766E]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Composer Textarea */}
          <div>
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write something worth a visit"
              maxLength={180}
              className="w-full resize-none rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] p-4 text-sm text-[#111827] outline-none transition-colors placeholder:text-[#9CA3AF] focus:border-[#0F766E] focus:bg-[#FFFFFF] focus:ring-2 focus:ring-[#0F766E]/15"
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {QUICK_FILL_CHIPS.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => setMessage(chip.text)}
                    className="rounded-full border border-[#E5E7EB] bg-[#FFFFFF] px-3 py-1 text-xs font-medium text-[#4B5563] transition-colors hover:border-[#0F766E]/40 hover:bg-[#F0FDFA] hover:text-[#0F766E]"
                  >
                    + {chip.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-[#4B5563]">
                {message.length}/180
              </span>
            </div>
          </div>

          {/* Optional +1 Bonus Stamp & Schedule */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAddOffer((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                addOffer
                  ? "bg-[#059669] text-white"
                  : "border border-[#E5E7EB] bg-[#F8F9FA] text-[#4B5563] hover:bg-[#F0FDFA] hover:text-[#0F766E]"
              }`}
            >
              <Gift className="h-3.5 w-3.5" />
              {addOffer ? "+1 bonus stamp attached" : "Add an offer"}
            </button>

            <button
              type="button"
              onClick={() => setShowSchedule((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                showSchedule
                  ? "bg-[#0F766E] text-white"
                  : "border border-[#E5E7EB] bg-[#F8F9FA] text-[#4B5563] hover:bg-[#F0FDFA] hover:text-[#0F766E]"
              }`}
            >
              <CalendarClock className="h-3.5 w-3.5" />
              Send it later
            </button>

            <button
              type="button"
              disabled={isSending}
              onClick={() => void handleCampaignAction("draft")}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F8F9FA] px-3.5 py-1.5 text-xs font-semibold text-[#4B5563] hover:bg-[#F0FDFA] hover:text-[#0F766E] disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              Save it
            </button>
          </div>

          {showSchedule && (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] p-3">
              <Clock className="h-4 w-4 text-[#4B5563]" />
              <input
                type="datetime-local"
                value={scheduledFor}
                onChange={(e) => setScheduledFor(e.target.value)}
                className="flex-1 rounded-xl border border-[#E5E7EB] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#111827] outline-none"
              />
              <button
                type="button"
                disabled={isSending}
                onClick={() => void handleCampaignAction("scheduled")}
                className="rounded-full bg-[#0F766E] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#115E59] disabled:opacity-50"
              >
                Schedule
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-2xl border border-[#DC2626]/20 bg-red-50 px-4 py-2.5 text-xs text-[#DC2626]">
              {errorMsg}
            </div>
          )}

          <button
            type="button"
            disabled={isSending}
            onClick={() => void handleCampaignAction("sent")}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0F766E] px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#115E59] disabled:opacity-60"
          >
            {isSending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            Send to {activeRecipientCount}{" "}
            {activeRecipientCount === 1 ? "person" : "people"}
          </button>
        </div>

        {/* Live Lock-Screen Preview Card */}
        <div className="flex flex-col justify-between rounded-3xl border border-[#0F766E]/25 bg-gradient-to-br from-[#0F766E] via-[#115E59] to-[#134E4A] p-5 text-white shadow-lg lg:col-span-5">
          <div>
            <div className="flex items-center justify-between text-[11px] font-medium text-white/75">
              <span>Live lock-screen preview</span>
              <span>iPhone &amp; Android</span>
            </div>

            <div className="mt-5 text-center">
              <p className="text-4xl font-semibold tracking-tight text-white">
                9:41
              </p>
              <p className="mt-0.5 text-xs text-white/75">Monday, Today</p>
            </div>

            <div className="mt-6 rounded-3xl border border-white/20 bg-white/15 p-4 backdrop-blur-xl">
              <div className="flex items-start gap-3">
                {merchant.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={merchant.logo_url}
                    alt={merchant.shop_name}
                    className="h-10 w-10 shrink-0 rounded-xl object-cover"
                  />
                ) : (
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold"
                    style={{ backgroundColor: brandBg, color: brandFg }}
                  >
                    {initials}
                  </span>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-bold text-white">
                      {merchant.shop_name}
                    </p>
                    <span className="text-[11px] text-white/70">now</span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-white/90">
                    {message.trim() ||
                      "Write something worth a visit — it appears right here on their lock screen."}
                  </p>
                  {addOffer && (
                    <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                      <Sparkles className="h-2.5 w-2.5" />
                      +1 bonus stamp included
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <p className="mt-5 text-center text-[11px] text-white/75">
            Delivered straight to Wallet passes — no app install needed.
          </p>
        </div>
      </div>

      {/* Section 2: Automated Triggers ("Autopilot") */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-[#111827]">
              Autopilot
            </h2>
            <p className="text-xs text-[#4B5563]">
              Automatic lock-screen nudges that bring customers back on their
              own.
            </p>
          </div>
          {isSavingSettings && (
            <span className="text-xs font-medium text-[#0F766E]">Saving…</span>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {/* Trigger 1: When someone slips away */}
          <div className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-5 shadow-xs">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-[#D97706]">
                  <UserX className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-[#111827]">
                    When someone slips away
                  </h3>
                  <p className="mt-0.5 text-xs text-[#4B5563]">
                    Once, when they are late for a visit.
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label="Toggle win-back trigger"
                onClick={() =>
                  void saveAutopilotSettings({
                    ...settings,
                    slippingAwayEnabled: !settings.slippingAwayEnabled,
                  })
                }
                className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                  settings.slippingAwayEnabled
                    ? "bg-[#0F766E]"
                    : "bg-[#E5E7EB]"
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                    settings.slippingAwayEnabled ? "left-5.5" : "left-0.5"
                  }`}
                />
              </button>
            </div>

            <textarea
              rows={3}
              value={settings.slippingAwayMessage}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  slippingAwayMessage: e.target.value,
                }))
              }
              onBlur={() => void saveAutopilotSettings(settings)}
              className="mt-4 w-full resize-none rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] p-3 text-xs text-[#111827] outline-none focus:border-[#0F766E] focus:bg-[#FFFFFF]"
            />
          </div>

          {/* Trigger 2: On their birthday */}
          <div className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-5 shadow-xs">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F0FDFA] text-[#0F766E]">
                  <Cake className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-[#111827]">
                    On their birthday
                  </h3>
                  <p className="mt-0.5 text-xs text-[#4B5563]">
                    Happy birthday, with a bonus stamp.
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label="Toggle birthday trigger"
                onClick={() =>
                  void saveAutopilotSettings({
                    ...settings,
                    birthdayEnabled: !settings.birthdayEnabled,
                  })
                }
                className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                  settings.birthdayEnabled ? "bg-[#0F766E]" : "bg-[#E5E7EB]"
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                    settings.birthdayEnabled ? "left-5.5" : "left-0.5"
                  }`}
                />
              </button>
            </div>

            <textarea
              rows={2}
              value={settings.birthdayMessage}
              onChange={(e) =>
                setSettings((s) => ({ ...s, birthdayMessage: e.target.value }))
              }
              onBlur={() => void saveAutopilotSettings(settings)}
              className="mt-4 w-full resize-none rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] p-3 text-xs text-[#111827] outline-none focus:border-[#0F766E] focus:bg-[#FFFFFF]"
            />

            <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] px-3.5 py-2">
              <label
                htmlFor="birthday-bonus"
                className="text-xs font-semibold text-[#111827]"
              >
                Bonus stamps
              </label>
              <input
                id="birthday-bonus"
                type="number"
                min={1}
                max={5}
                value={settings.birthdayBonusStamps}
                onChange={(e) => {
                  const val = Math.max(
                    1,
                    Math.min(5, Number(e.target.value) || 1)
                  );
                  void saveAutopilotSettings({
                    ...settings,
                    birthdayBonusStamps: val,
                  });
                }}
                className="w-16 rounded-xl border border-[#E5E7EB] bg-[#FFFFFF] px-2.5 py-1 text-center text-xs font-bold text-[#111827] outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Section 3: Quiet Hours & Cap ("Never too much") */}
      <div className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-5 shadow-xs sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F0FDFA] text-[#0F766E]">
            <Moon className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[#111827]">Never too much</h2>
            <p className="mt-0.5 text-xs text-[#4B5563]">
              Nothing goes out in quiet hours, only news about their own card,
              such as a reward.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#4B5563]">
              Quiet from
            </label>
            <select
              value={settings.quietFrom}
              onChange={(e) =>
                void saveAutopilotSettings({
                  ...settings,
                  quietFrom: e.target.value,
                })
              }
              className="mt-1.5 w-full rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] px-3.5 py-2.5 text-sm font-medium text-[#111827] outline-none focus:border-[#0F766E]"
            >
              {QUIET_HOURS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#4B5563]">
              Until
            </label>
            <select
              value={settings.quietUntil}
              onChange={(e) =>
                void saveAutopilotSettings({
                  ...settings,
                  quietUntil: e.target.value,
                })
              }
              className="mt-1.5 w-full rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] px-3.5 py-2.5 text-sm font-medium text-[#111827] outline-none focus:border-[#0F766E]"
            >
              {QUIET_UNTIL_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#4B5563]">
              Most messages a week, per person
            </label>
            <select
              value={settings.weeklyLimit}
              onChange={(e) =>
                void saveAutopilotSettings({
                  ...settings,
                  weeklyLimit: e.target
                    .value as MessagingSettings["weeklyLimit"],
                })
              }
              className="mt-1.5 w-full rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] px-3.5 py-2.5 text-sm font-medium text-[#111827] outline-none focus:border-[#0F766E]"
            >
              <option value="one">One, the best</option>
              <option value="two">Two</option>
              <option value="unlimited">Unlimited</option>
            </select>
          </div>
        </div>
      </div>

      {/* Campaign Log / Saved Drafts */}
      {cachedCampaignsFallback.length > 0 && (
        <div className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-5 shadow-xs sm:p-6">
          <h3 className="text-sm font-bold text-[#111827]">
            Recent campaigns &amp; drafts
          </h3>
          <div className="mt-3 divide-y divide-[#E5E7EB]">
            {cachedCampaignsFallback.slice(0, 6).map((c) => (
              <div
                key={c.id}
                className="flex items-start justify-between gap-3 py-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        c.status === "sent"
                          ? "bg-emerald-50 text-[#059669]"
                          : c.status === "scheduled"
                          ? "bg-amber-50 text-[#D97706]"
                          : "bg-[#F8F9FA] text-[#4B5563]"
                      }`}
                    >
                      {c.status}
                    </span>
                    <span className="text-[#4B5563]">
                      {c.segment.replace("_", " ")} ({c.recipientCount})
                    </span>
                    {c.bonusStampAdded && (
                      <span className="rounded-full bg-[#F0FDFA] px-2 py-0.5 text-[10px] font-semibold text-[#0F766E]">
                        +1 bonus stamp
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[#111827]">{c.message}</p>
                </div>

                {c.status === "draft" && (
                  <button
                    type="button"
                    onClick={() => {
                      setMessage(c.message);
                      setSegment(c.segment);
                      setAddOffer(c.bonusStampAdded);
                    }}
                    className="shrink-0 rounded-full border border-[#E5E7EB] px-3 py-1 text-[11px] font-semibold text-[#111827] hover:bg-[#F0FDFA] hover:text-[#0F766E]"
                  >
                    Load
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
