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

  return (
    <div className="space-y-6">
      {/* Greeting & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500">
            Today · {merchant.shop_name}
            {isMultiStoreEnabled && activeLocationName
              ? ` · ${activeLocationName}`
              : ""}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#18181B]">
            Live overview
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-[#F4F2ED] px-3.5 py-2 text-xs font-semibold text-[#18181B] hover:bg-white"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
          <Link
            href="/scan"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#1C1917] px-4 py-2 text-xs font-semibold text-[#F4F2ED] hover:bg-black"
          >
            <QrCode className="h-3.5 w-3.5" />
            Scan pass
          </Link>
        </div>
      </div>

      {/* Bento Metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-3xl border border-black/10 bg-[#F4F2ED] p-5 shadow-2xs">
          <div className="flex items-center justify-between text-[#52525B]">
            <span className="text-[11px] font-semibold uppercase tracking-wider">
              Stamps today
            </span>
            <Sparkles className="h-4 w-4" />
          </div>
          <p className="mt-3 font-mono text-3xl font-extrabold text-[#18181B]">
            {stampsToday}
          </p>
          <p className="mt-1 text-xs text-[#52525B]">
            {totalStampsIssued} issued all-time
          </p>
        </div>

        <div className="rounded-3xl border border-black/10 bg-[#F4F2ED] p-5 shadow-2xs">
          <div className="flex items-center justify-between text-[#52525B]">
            <span className="text-[11px] font-semibold uppercase tracking-wider">
              Wallet members
            </span>
            <Users className="h-4 w-4" />
          </div>
          <p className="mt-3 font-mono text-3xl font-extrabold text-[#18181B]">
            {activeMembers}
          </p>
          <p className="mt-1 text-xs text-[#52525B]">
            Active on Apple &amp; Google
          </p>
        </div>

        <div className="col-span-2 rounded-3xl border border-black/10 bg-[#1C1917] p-5 text-[#F4F2ED] shadow-2xs sm:col-span-1">
          <div className="flex items-center justify-between text-stone-300">
            <span className="text-[11px] font-semibold uppercase tracking-wider">
              Rewards redeemed
            </span>
            <Gift className="h-4 w-4 text-[#A3E635]" />
          </div>
          <p className="mt-3 font-mono text-3xl font-extrabold text-white">
            {totalRewardsRedeemed}
          </p>
          <p className="mt-1 text-xs text-stone-300">
            Goal: {program.stamps_required} → {program.reward_title}
          </p>
        </div>
      </div>

      {/* Quick Share Card CTA */}
      <div className="rounded-3xl border border-black/10 bg-[#F4F2ED] p-5 shadow-2xs">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
              <Share2 className="h-3.5 w-3.5" />
              Share your card
            </div>
            <p className="mt-1 text-sm font-semibold text-zinc-900">
              Put your QR code on the counter or send your join link.
            </p>
            <p className="mt-0.5 truncate font-mono text-xs text-zinc-500">
              {joinUrl}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyJoin()}
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-4 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-100"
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
              className="inline-flex items-center gap-1.5 rounded-full bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              <Printer className="h-3.5 w-3.5" />
              Print QR poster
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Check-In Feed */}
      <div className="rounded-3xl border border-black/10 bg-[#F4F2ED] p-6 shadow-2xs">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold tracking-tight text-zinc-950">
            Recent check-ins
          </h2>
          <Link
            href="/dashboard/customers"
            className="text-xs font-semibold text-zinc-600 underline hover:text-zinc-950"
          >
            View all ({passes.length})
          </Link>
        </div>

        {passes.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-zinc-200 bg-[#F7F6F2] p-8 text-center">
            <p className="text-sm font-semibold text-zinc-900">
              Nobody has it yet.
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Print your counter poster or open your join link to enroll your
              first customer.
            </p>
            <div className="mt-4 flex justify-center gap-2">
              <Link
                href="/dashboard/posters"
                className="rounded-full bg-zinc-950 px-4 py-2 text-xs font-semibold text-white"
              >
                Print poster
              </Link>
              <Link
                href={joinPath}
                target="_blank"
                className="rounded-full border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-800"
              >
                Test join page
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-zinc-100">
            {passes.slice(0, 8).map((pass) => {
              const code = getMemberCode(pass.id);
              const ready = pass.current_stamps >= program.stamps_required;
              const redeemed = passRedemptions[pass.id] ?? 0;
              const busy = mutatingId === pass.id;
              const cooldownWarning = cooldownWarnings[pass.id];

              return (
                <div key={pass.id} className="py-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-zinc-950">
                          {pass.customer_name}
                        </p>
                        <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-zinc-600">
                          {code}
                        </span>
                        {redeemed > 0 && (
                          <span className="rounded-full bg-zinc-900 px-2 py-0.5 text-[11px] font-semibold text-white">
                            {redeemed} redeemed ·{" "}
                            {redeemed * program.stamps_required} stamps
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {pass.customer_phone}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="mr-1 font-mono text-sm font-bold text-zinc-900">
                        {pass.current_stamps}/{program.stamps_required}
                      </span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleQuickAction(pass.id, "stamp")}
                        className="inline-flex items-center gap-1 rounded-full bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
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
                          className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                          <Gift className="h-3 w-3" />
                          Redeem
                        </button>
                      )}
                    </div>
                  </div>

                  {cooldownWarning && (
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs text-amber-950">
                      <span className="flex items-center gap-1.5 font-semibold">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                        {cooldownWarning}
                      </span>
                      {role !== "staff" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void handleQuickAction(pass.id, "stamp", true)
                          }
                          className="rounded-full bg-amber-600 px-3 py-1 text-[11px] font-extrabold text-white hover:bg-amber-700 disabled:opacity-60"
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
  );
}
