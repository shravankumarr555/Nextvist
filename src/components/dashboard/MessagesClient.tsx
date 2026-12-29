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
  const brandBg = normalizeHex(merchant.brand_color, "#18181B");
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
        <div className="fixed right-4 top-20 z-50 flex items-center gap-1.5 rounded-full bg-zinc-950 px-4 py-2 text-xs font-semibold text-white shadow-lg">
          <Check className="h-3.5 w-3.5 text-emerald-400" />
          {toast}
        </div>
      )}

      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#6B587C]/60 bg-[#6B587C]/35 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#F3BF4C]">
          <Bell className="h-3 w-3" />
          Lock Screen Messages
        </span>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#F8F7FA]">
          Say it on their lock screen
        </h1>
        <p className="mt-1 text-sm text-[#C5BCD0]">
          Reach Apple Wallet &amp; Google Wallet holders without SMS fees or an
          app download.
        </p>
      </div>

      {mockWalletMode && !googleWalletDirectConfigured && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <p className="font-bold">
              MOCK_WALLET_MODE is currently enabled — live phone lock-screen
              pushes are paused
            </p>
            <p className="mt-1 leading-relaxed text-amber-900">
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
        <div className="flex items-start gap-3 rounded-2xl border border-red-300 bg-red-50 p-4 text-xs text-red-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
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
        <div className="space-y-4 rounded-3xl border border-black/10 bg-[#F4F2ED] p-5 shadow-2xs sm:p-6 lg:col-span-7">
          {/* Audience Segment Tabs */}
          {locations.length > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-black/10 bg-white/75 px-3.5 py-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-700">
                <MapPin className="h-3.5 w-3.5 text-[#6B587C]" />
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
                className="rounded-xl border border-black/10 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-900 outline-none"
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
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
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
                      ? "bg-zinc-950 text-white"
                      : "border border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100"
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
              className="w-full resize-none rounded-2xl border border-zinc-200 bg-[#F7F6F2] p-4 text-sm text-zinc-950 outline-none transition-colors placeholder:text-zinc-400 focus:border-zinc-950 focus:bg-white"
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {QUICK_FILL_CHIPS.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => setMessage(chip.text)}
                    className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700 transition-colors hover:border-zinc-400 hover:bg-zinc-50"
                  >
                    + {chip.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-zinc-400">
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
                  ? "bg-emerald-600 text-white"
                  : "border border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100"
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
                  ? "bg-zinc-900 text-white"
                  : "border border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100"
              }`}
            >
              <CalendarClock className="h-3.5 w-3.5" />
              Send it later
            </button>

            <button
              type="button"
              disabled={isSending}
              onClick={() => void handleCampaignAction("draft")}
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-3.5 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              Save it
            </button>
          </div>

          {showSchedule && (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-zinc-200 bg-[#F7F6F2] p-3">
              <Clock className="h-4 w-4 text-zinc-500" />
              <input
                type="datetime-local"
                value={scheduledFor}
                onChange={(e) => setScheduledFor(e.target.value)}
                className="flex-1 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-900 outline-none"
              />
              <button
                type="button"
                disabled={isSending}
                onClick={() => void handleCampaignAction("scheduled")}
                className="rounded-full bg-zinc-950 px-4 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
              >
                Schedule
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          <button
            type="button"
            disabled={isSending}
            onClick={() => void handleCampaignAction("sent")}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-zinc-800 disabled:opacity-60"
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
        <div className="flex flex-col justify-between rounded-3xl border border-[#F3BF4C]/25 bg-gradient-to-br from-[#6B587C] via-[#564566] to-[#2C2830] p-5 text-[#F8F7FA] shadow-xl lg:col-span-5">
          <div>
            <div className="flex items-center justify-between text-[11px] font-medium text-zinc-400">
              <span>Live lock-screen preview</span>
              <span>iPhone &amp; Android</span>
            </div>

            <div className="mt-5 text-center">
              <p className="text-4xl font-semibold tracking-tight text-white/95">
                9:41
              </p>
              <p className="mt-0.5 text-xs text-zinc-400">Monday, Today</p>
            </div>

            <div className="mt-6 rounded-3xl border border-white/15 bg-white/12 p-4 backdrop-blur-xl">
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
                    <span className="text-[11px] text-white/60">now</span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-white/90">
                    {message.trim() ||
                      "Write something worth a visit — it appears right here on their lock screen."}
                  </p>
                  {addOffer && (
                    <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                      <Sparkles className="h-2.5 w-2.5" />
                      +1 bonus stamp included
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <p className="mt-5 text-center text-[11px] text-zinc-400">
            Delivered straight to Wallet passes — no app install needed.
          </p>
        </div>
      </div>

      {/* Section 2: Automated Triggers ("Autopilot") */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-zinc-950">
              Autopilot
            </h2>
            <p className="text-xs text-zinc-500">
              Automatic lock-screen nudges that bring customers back on their
              own.
            </p>
          </div>
          {isSavingSettings && (
            <span className="text-xs font-medium text-zinc-500">Saving…</span>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {/* Trigger 1: When someone slips away */}
          <div className="rounded-3xl border border-black/10 bg-[#F4F2ED] p-5 shadow-2xs">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
                  <UserX className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-zinc-950">
                    When someone slips away
                  </h3>
                  <p className="mt-0.5 text-xs text-zinc-500">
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
                    ? "bg-emerald-600"
                    : "bg-zinc-200"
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
              className="mt-4 w-full resize-none rounded-2xl border border-zinc-200 bg-[#F7F6F2] p-3 text-xs text-zinc-900 outline-none focus:border-zinc-950 focus:bg-white"
            />
          </div>

          {/* Trigger 2: On their birthday */}
          <div className="rounded-3xl border border-black/10 bg-[#F4F2ED] p-5 shadow-2xs">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-pink-50 text-pink-700">
                  <Cake className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-zinc-950">
                    On their birthday
                  </h3>
                  <p className="mt-0.5 text-xs text-zinc-500">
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
                  settings.birthdayEnabled ? "bg-emerald-600" : "bg-zinc-200"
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
              className="mt-4 w-full resize-none rounded-2xl border border-zinc-200 bg-[#F7F6F2] p-3 text-xs text-zinc-900 outline-none focus:border-zinc-950 focus:bg-white"
            />

            <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-[#F7F6F2] px-3.5 py-2">
              <label
                htmlFor="birthday-bonus"
                className="text-xs font-semibold text-zinc-700"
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
                className="w-16 rounded-xl border border-zinc-200 bg-white px-2.5 py-1 text-center text-xs font-bold text-zinc-950 outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Section 3: Quiet Hours & Cap ("Never too much") */}
      <div className="rounded-3xl border border-black/10 bg-[#F4F2ED] p-5 shadow-2xs sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-800">
            <Moon className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-bold text-zinc-950">Never too much</h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              Nothing goes out in quiet hours, only news about their own card,
              such as a reward.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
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
              className="mt-1.5 w-full rounded-2xl border border-zinc-200 bg-[#F7F6F2] px-3.5 py-2.5 text-sm font-medium text-zinc-950 outline-none focus:border-zinc-950"
            >
              {QUIET_HOURS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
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
              className="mt-1.5 w-full rounded-2xl border border-zinc-200 bg-[#F7F6F2] px-3.5 py-2.5 text-sm font-medium text-zinc-950 outline-none focus:border-zinc-950"
            >
              {QUIET_UNTIL_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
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
              className="mt-1.5 w-full rounded-2xl border border-zinc-200 bg-[#F7F6F2] px-3.5 py-2.5 text-sm font-medium text-zinc-950 outline-none focus:border-zinc-950"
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
        <div className="rounded-3xl border border-zinc-200/80 bg-white p-5 shadow-2xs sm:p-6">
          <h3 className="text-sm font-bold text-zinc-950">
            Recent campaigns &amp; drafts
          </h3>
          <div className="mt-3 divide-y divide-zinc-100">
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
                          ? "bg-emerald-50 text-emerald-700"
                          : c.status === "scheduled"
                          ? "bg-amber-50 text-amber-700"
                          : "bg-zinc-100 text-zinc-600"
                      }`}
                    >
                      {c.status}
                    </span>
                    <span className="text-zinc-500">
                      {c.segment.replace("_", " ")} ({c.recipientCount})
                    </span>
                    {c.bonusStampAdded && (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        +1 bonus stamp
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-zinc-800">{c.message}</p>
                </div>

                {c.status === "draft" && (
                  <button
                    type="button"
                    onClick={() => {
                      setMessage(c.message);
                      setSegment(c.segment);
                      setAddOffer(c.bonusStampAdded);
                    }}
                    className="shrink-0 rounded-full border border-zinc-200 px-3 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-100"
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
