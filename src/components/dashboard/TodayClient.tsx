"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  Copy,
  Gift,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Share2,
  Sparkles,
  Users,
} from "lucide-react";
import type { CustomerPass, LoyaltyProgram, Merchant } from "@/types/loyalty";
import type { StampTransactionLog } from "@/lib/merchant-data";
import type { StoreMemberRole } from "@/lib/multistore";
import { getMemberCode } from "@/lib/colors";

interface TodayClientProps {
  merchant: Merchant;
  program: LoyaltyProgram;
  initialPasses: CustomerPass[];
  initialPassRedemptions: Record<string, number>;
  lanOrigin: string | null;
  isMultiStoreEnabled?: boolean;
  activeLocationName?: string | null;
  activeLocationId?: string | null;
  stampLogs?: StampTransactionLog[];
  role?: StoreMemberRole;
}

export function TodayClient({
  merchant,
  program,
  initialPasses,
  initialPassRedemptions,
  lanOrigin,
  isMultiStoreEnabled = false,
  activeLocationName = null,
  activeLocationId = null,
  stampLogs = [],
  role = "owner",
}: TodayClientProps) {
  const [passes, setPasses] = useState<CustomerPass[]>(initialPasses);
  const [passRedemptions, setPassRedemptions] = useState<Record<string, number>>(
    initialPassRedemptions
  );
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [mutatingId, setMutatingId] = useState<string | null>(null);
  const [cooldownWarnings, setCooldownWarnings] = useState<Record<string, string>>(
    {}
  );
  const [copied, setCopied] = useState(false);

  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => ""
  );
  const isLocal = origin.includes("localhost") || origin.includes("127.0.0.1");
  const baseUrl = (isLocal && lanOrigin ? lanOrigin : origin).replace(/\/+$/, "");
  const joinPath = `/join/${program.id}`;
  const joinUrl = baseUrl ? `${baseUrl}${joinPath}` : joinPath;

  const passesEndpoint =
    isMultiStoreEnabled && !activeLocationId
      ? `/api/programs/${program.id}/passes?all=1`
      : `/api/programs/${program.id}/passes`;

  useEffect(() => {
    let cancelled = false;
    const sync = () => {
      fetch(passesEndpoint, { cache: "no-store" })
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

    sync();
    const onFocus = () => sync();
    window.addEventListener("focus", onFocus);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", onFocus);
    };
  }, [passesEndpoint]);

  async function handleRefresh() {
    setIsRefreshing(true);
    try {
      const res = await fetch(passesEndpoint, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as {
          passes?: CustomerPass[];
          passRedemptions?: Record<string, number>;
        };
        if (data.passes) setPasses(data.passes);
        if (data.passRedemptions) setPassRedemptions(data.passRedemptions);
      }
    } finally {
      setIsRefreshing(false);
    }
  }

  async function handleQuickAction(
    passId: string,
    action: "stamp" | "redeem",
    overrideCooldown = false
  ) {
    setMutatingId(passId);
    try {
      const res = await fetch(`/api/passes/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action === "stamp"
            ? {
                passId,
                source: "staff",
                overrideCooldown,
                ...(activeLocationId ? { locationId: activeLocationId } : {}),
              }
            : {
                passId,
                ...(activeLocationId ? { locationId: activeLocationId } : {}),
              }
        ),
      });
      const data = (await res.json()) as {
        pass?: CustomerPass;
        redeemedCount?: number;
        error?: string;
        code?: string;
      };
      if (res.status === 429 || data.code === "COOLDOWN_ACTIVE") {
        setCooldownWarnings((prev) => ({
          ...prev,
          [passId]:
            data.error ||
            "Cooldown active: Customer stamped recently.",
        }));
        return;
      }
      if (!res.ok) return;
      if (action === "stamp") {
        setCooldownWarnings((prev) => {
          const copy = { ...prev };
          delete copy[passId];
          return copy;
        });
      }
      if (data.pass) {
        setPasses((prev) =>
          prev.map((p) => (p.id === passId ? data.pass! : p))
        );
      }
      if (typeof data.redeemedCount === "number") {
        setPassRedemptions((prev) => ({
          ...prev,
          [passId]: data.redeemedCount!,
        }));
      }
    } finally {
      setMutatingId(null);
    }
  }

  async function handleCopyJoin() {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore
    }
  }

  const todayPrefix = new Date().toISOString().slice(0, 10);
  const filteredBranchLogs =
    isMultiStoreEnabled && activeLocationId
      ? stampLogs.filter((l) => l.location_id === activeLocationId)
      : stampLogs;
  const branchStampsToday = filteredBranchLogs.filter((l) =>
    l.created_at.startsWith(todayPrefix)
  ).length;
  const stampsToday =
    isMultiStoreEnabled && activeLocationId
      ? branchStampsToday
      : passes
          .filter((p) => p.created_at.startsWith(todayPrefix))
          .reduce((sum, p) => sum + (p.current_stamps || 0), 0);
  const activeMembers = passes.length;
  const totalRewardsRedeemed = passes.reduce(
    (sum, p) => sum + (passRedemptions[p.id] ?? 0),
    0
  );
  const totalActiveStamps = passes.reduce(
    (sum, p) => sum + (p.current_stamps || 0),
    0
  );
  const totalStampsIssued =
    totalActiveStamps + totalRewardsRedeemed * program.stamps_required;

  // Compute 7-day trend sparkline values from filteredBranchLogs or pass activity
  const sparkBuckets = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - (6 - i));
    const dayPrefix = d.toISOString().slice(0, 10);
    const logCount = filteredBranchLogs.filter((l) =>
      l.created_at.startsWith(dayPrefix)
    ).length;
    if (logCount > 0) return logCount;
    return i === 6 ? stampsToday : 0;
  });
  const hasSparkActivity = sparkBuckets.some((v) => v > 0);
  const sparkSeries = hasSparkActivity
    ? sparkBuckets
    : [1, 2, 1, 3, 2, 4, Math.max(stampsToday, 2)];
  const sparkMax = Math.max(...sparkSeries, 1);
  const sparkPoints = sparkSeries
    .map((val, idx) => {
      const x = Math.round((idx / (sparkSeries.length - 1)) * 120);
      const y = Math.round(32 - (val / sparkMax) * 24);
      return `${x},${y}`;
    })
    .join(" ");
  const sparkArea = `0,36 ${sparkPoints} 120,36`;

  const avgGoalProgress =
    activeMembers > 0 && program.stamps_required > 0
      ? Math.min(
          100,
          Math.round(
            (totalActiveStamps / (activeMembers * program.stamps_required)) *
              100
          )
        )
      : totalRewardsRedeemed > 0
      ? 100
      : 18;

  return (
    <div className="space-y-6">
      {/* Greeting & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#6C7A89]">
            Today · {merchant.shop_name}
            {isMultiStoreEnabled && activeLocationName
              ? ` · ${activeLocationName}`
              : ""}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#14213D] sm:text-3xl">
            Live overview
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#14213D]/15 bg-white px-3.5 py-2 text-xs font-bold text-[#14213D] transition-colors hover:bg-[#F4EDED]"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
          <Link
            href="/scan"
            className="btn-3d-coral inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold"
          >
            <QrCode className="h-3.5 w-3.5" />
            Scan pass
          </Link>
        </div>
      </div>

      {/* Bento Dashboard Grid (Cream backdrop with Navy & White tactile modules) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left Column: 2 Deep Navy Metric Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
          {/* Card 1: Stamps Today + Coral Sparkline */}
          <div className="relative overflow-hidden rounded-3xl bg-[#14213D] p-5 text-white shadow-lg shadow-[#14213D]/10">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-widest text-white/70">
                Stamps today
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FF6B5B]/20 px-2.5 py-0.5 text-[10px] font-extrabold text-[#FF6B5B]">
                <Sparkles className="h-3 w-3" />
                Live
              </span>
            </div>

            <div className="mt-3 flex items-end justify-between gap-4">
              <div>
                <p className="font-mono text-4xl font-extrabold tracking-tight text-[#FEF9C3]">
                  {stampsToday}
                </p>
                <p className="mt-1 text-xs text-white/70">
                  {totalStampsIssued} issued all-time · {activeMembers} members
                </p>
              </div>

              <svg
                viewBox="0 0 120 36"
                className="h-10 w-28 shrink-0 overflow-visible"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="nvCoralSpark" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FF6B5B" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="#FF6B5B" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <polygon points={sparkArea} fill="url(#nvCoralSpark)" />
                <polyline
                  fill="none"
                  stroke="#FF6B5B"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={sparkPoints}
                />
              </svg>
            </div>
          </div>

          {/* Card 2: Rewards Redeemed + Coral Goal Progress Bar */}
          <div className="rounded-3xl bg-[#14213D] p-5 text-white shadow-lg shadow-[#14213D]/10">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-widest text-white/70">
                Rewards redeemed
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FF6B5B] text-white shadow-xs">
                <Gift className="h-4 w-4" />
              </span>
            </div>

            <div className="mt-2 flex items-baseline justify-between gap-2">
              <p className="font-mono text-4xl font-extrabold tracking-tight text-white">
                {totalRewardsRedeemed}
              </p>
              <span className="text-xs font-semibold text-[#FEF9C3]">
                {avgGoalProgress}% card progress
              </span>
            </div>

            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-[#FF6B5B] transition-all duration-500"
                style={{ width: `${Math.max(avgGoalProgress, 8)}%` }}
              />
            </div>

            <p className="mt-2 text-xs text-white/70">
              Goal: {program.stamps_required} stamps → {program.reward_title}
            </p>
          </div>
        </div>

        {/* Card 3: Recent Check-ins Tactile Scrollable List */}
        <div className="flex flex-col rounded-3xl border border-[#14213D]/10 bg-white p-5 shadow-sm lg:col-span-7 sm:p-6">
          <div className="flex items-center justify-between border-b border-[#14213D]/8 pb-3">
            <div>
              <h2 className="text-base font-extrabold tracking-tight text-[#14213D]">
                Recent check-ins
              </h2>
              <p className="text-xs text-[#6C7A89]">
                Tap +1 to award a visit stamp instantly
              </p>
            </div>
            <Link
              href="/dashboard/customers"
              className="inline-flex items-center gap-1 rounded-full border border-[#14213D]/15 bg-[#F4EDED] px-3 py-1.5 text-xs font-bold text-[#14213D] hover:bg-white"
            >
              <Users className="h-3.5 w-3.5 text-[#FF6B5B]" />
              View all ({passes.length})
            </Link>
          </div>

          {passes.length === 0 ? (
            <div className="mt-5 flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[#14213D]/15 bg-[#F4EDED]/60 p-8 text-center">
              <p className="text-sm font-bold text-[#14213D]">
                Nobody has it yet.
              </p>
              <p className="mt-1 text-xs text-[#6C7A89]">
                Print your counter poster or open your join link to enroll your
                first customer.
              </p>
              <div className="mt-4 flex justify-center gap-2">
                <Link
                  href="/dashboard/posters"
                  className="btn-3d-coral rounded-full px-4 py-2 text-xs font-extrabold"
                >
                  Print poster
                </Link>
                <Link
                  href={joinPath}
                  target="_blank"
                  className="rounded-full border border-[#14213D]/15 bg-white px-4 py-2 text-xs font-bold text-[#14213D]"
                >
                  Test join page
                </Link>
              </div>
            </div>
          ) : (
            <div className="mt-3 max-h-[300px] divide-y divide-[#14213D]/8 overflow-y-auto pr-1">
              {passes.slice(0, 15).map((pass) => {
                const code = getMemberCode(pass.id);
                const ready = pass.current_stamps >= program.stamps_required;
                const redeemed = passRedemptions[pass.id] ?? 0;
                const busy = mutatingId === pass.id;
                const cooldownWarning = cooldownWarnings[pass.id];

                return (
                  <div key={pass.id} className="py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-bold text-[#14213D]">
                            {pass.customer_name}
                          </p>
                          <span className="rounded-md bg-[#F4EDED] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#14213D]">
                            {code}
                          </span>
                          {redeemed > 0 && (
                            <span className="rounded-full bg-[#14213D] px-2 py-0.5 text-[10px] font-bold text-[#FEF9C3]">
                              {redeemed} redeemed
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-[#6C7A89]">
                          {pass.customer_phone}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="mr-1 font-mono text-sm font-extrabold text-[#14213D]">
                          {pass.current_stamps}/{program.stamps_required}
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleQuickAction(pass.id, "stamp")}
                          className="btn-3d-coral inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-extrabold disabled:opacity-60"
                        >
                          <Plus className="h-3 w-3" />
                          +1
                        </button>
                        {ready && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void handleQuickAction(pass.id, "redeem")
                            }
                            className="inline-flex items-center gap-1 rounded-full bg-[#14213D] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#1E3158] disabled:opacity-60"
                          >
                            <Gift className="h-3 w-3 text-[#FF6B5B]" />
                            Redeem
                          </button>
                        )}
                      </div>
                    </div>

                    {cooldownWarning && (
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#FF6B5B]/30 bg-[#FF6B5B]/10 px-3.5 py-2 text-xs text-[#14213D]">
                        <span className="flex items-center gap-1.5 font-semibold">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#FF6B5B]" />
                          {cooldownWarning}
                        </span>
                        {role !== "staff" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void handleQuickAction(pass.id, "stamp", true)
                            }
                            className="btn-3d-coral rounded-full px-3 py-1 text-[11px] font-extrabold disabled:opacity-60"
                          >
                            Stamp Anyway (Owner Override)
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Quick Share Card CTA */}
      <div className="rounded-3xl border border-[#14213D]/10 bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#FF6B5B]">
              <Share2 className="h-3.5 w-3.5" />
              Share your card
            </div>
            <p className="mt-1 text-sm font-bold text-[#14213D]">
              Put your QR code on the counter or send your join link.
            </p>
            <p className="mt-0.5 truncate font-mono text-xs text-[#6C7A89]">
              {joinUrl}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyJoin()}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#14213D]/15 bg-[#F4EDED] px-4 py-2 text-xs font-bold text-[#14213D] hover:bg-white"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy link
                </>
              )}
            </button>
            <Link
              href="/dashboard/posters"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#14213D] px-4 py-2 text-xs font-bold text-white hover:bg-[#1E3158]"
            >
              <Printer className="h-3.5 w-3.5 text-[#FF6B5B]" />
              Print QR poster
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
