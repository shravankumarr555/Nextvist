"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Gift,
  Plus,
  QrCode,
  RefreshCw,
  Search,
} from "lucide-react";
import type { CooldownCheckResult } from "@/lib/cooldown";
import type { StoreMemberRole } from "@/lib/multistore";
import type { CustomerPass, LoyaltyProgram } from "@/types/loyalty";
import { getMemberCode } from "@/lib/colors";

interface CustomersClientProps {
  program: LoyaltyProgram;
  initialPasses: CustomerPass[];
  initialPassRedemptions: Record<string, number>;
  role?: StoreMemberRole;
  isMultiStoreEnabled?: boolean;
  activeLocationId?: string | null;
}

export function CustomersClient({
  program,
  initialPasses,
  initialPassRedemptions,
  role = "owner",
  isMultiStoreEnabled = false,
  activeLocationId = null,
}: CustomersClientProps) {
  const [passes, setPasses] = useState<CustomerPass[]>(initialPasses);
  const [passRedemptions, setPassRedemptions] = useState<Record<string, number>>(
    initialPassRedemptions
  );
  const [query, setQuery] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [mutatingId, setMutatingId] = useState<string | null>(null);
  const [cooldownWarnings, setCooldownWarnings] = useState<Record<string, string>>(
    {}
  );
  const [toast, setToast] = useState<string | null>(null);

  const passesEndpoint =
    isMultiStoreEnabled && !activeLocationId
      ? `/api/programs/${program.id}/passes?all=1`
      : `/api/programs/${program.id}/passes`;

  useEffect(() => {
    let cancelled = false;
    fetch(passesEndpoint, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            passes?: CustomerPass[];
            passRedemptions?: Record<string, number>;
            cooldowns?: Record<string, CooldownCheckResult>;
          } | null
        ) => {
          if (cancelled || !data) return;
          if (data.passes) setPasses(data.passes);
          if (data.passRedemptions) setPassRedemptions(data.passRedemptions);
          if (data.cooldowns) {
            const nextWarnings: Record<string, string> = {};
            for (const [id, c] of Object.entries(data.cooldowns)) {
              if (c.active && c.ownerWarning) {
                nextWarnings[id] = c.ownerWarning;
              }
            }
            setCooldownWarnings(nextWarnings);
          }
        }
      )
      .catch(() => {});
    return () => {
      cancelled = true;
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
          cooldowns?: Record<string, CooldownCheckResult>;
        };
        if (data.passes) setPasses(data.passes);
        if (data.passRedemptions) setPassRedemptions(data.passRedemptions);
        if (data.cooldowns) {
          const nextWarnings: Record<string, string> = {};
          for (const [id, c] of Object.entries(data.cooldowns)) {
            if (c.active && c.ownerWarning) {
              nextWarnings[id] = c.ownerWarning;
            }
          }
          setCooldownWarnings(nextWarnings);
        }
      }
    } finally {
      setIsRefreshing(false);
    }
  }

  async function handleAction(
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
        isManualOverride?: boolean;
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

      if (!res.ok) {
        setToast(data.error || "Action failed.");
        setTimeout(() => setToast(null), 2600);
        return;
      }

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

      if (data.isManualOverride && data.pass) {
        setToast(`Manual override by owner: +1 stamp added for ${data.pass.customer_name}`);
        setTimeout(() => setToast(null), 3000);
      }
    } finally {
      setMutatingId(null);
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return passes;
    return passes.filter((p) => {
      const code = getMemberCode(p.id).toLowerCase();
      return (
        p.customer_name.toLowerCase().includes(q) ||
        p.customer_phone.toLowerCase().includes(q) ||
        code.includes(q)
      );
    });
  }, [passes, query]);

  return (
    <div className="space-y-5">
      {toast && (
        <div className="fixed right-4 top-20 z-50 rounded-full bg-zinc-950 px-4 py-2 text-xs font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#F8F7FA]">
            Customers
          </h1>
          <p className="text-xs text-[#C5BCD0]">
            {passes.length} enrolled wallet member{passes.length === 1 ? "" : "s"}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleRefresh()}
          disabled={isRefreshing}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#6B587C]/60 bg-[#362F3D] px-3.5 py-2 text-xs font-semibold text-[#F8F7FA] hover:bg-[#6B587C]"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 text-[#F3BF4C] ${
              isRefreshing ? "animate-spin" : ""
            }`}
          />
          Refresh
        </button>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#C5BCD0]" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by customer name, phone, or member code..."
          className="w-full rounded-2xl border border-[#6B587C]/60 bg-[#362F3D] py-3.5 pl-11 pr-4 text-sm text-[#F8F7FA] placeholder:text-[#C5BCD0]/60 shadow-2xs outline-none focus:border-[#F3BF4C]"
        />
      </div>

      {/* Customer List */}
      <div className="rounded-3xl border border-[#6B587C]/55 bg-[#362F3D] p-4 shadow-xl sm:p-6">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#6B587C]/60 bg-[#2C2830]/60 p-8 text-center">
            <p className="text-sm font-semibold text-[#F8F7FA]">
              {passes.length === 0
                ? "No customers enrolled yet"
                : "No customers match your search"}
            </p>
            <p className="mt-1 text-xs text-[#C5BCD0]">
              {passes.length === 0
                ? "Share your counter QR code to enroll customers."
                : "Try another name, phone number, or 6-character code."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#6B587C]/35">
            {filtered.map((pass) => {
              const code = getMemberCode(pass.id);
              const ready = pass.current_stamps >= program.stamps_required;
              const redeemed = passRedemptions[pass.id] ?? 0;
              const busy = mutatingId === pass.id;
              const cooldownWarning = cooldownWarnings[pass.id];

              return (
                <div key={pass.id} className="py-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-[#F8F7FA]">
                          {pass.customer_name}
                        </p>
                        <span className="rounded-md bg-[#2C2830] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#C5BCD0]">
                          {code}
                        </span>
                        {ready && (
                          <span className="rounded-full bg-[#F3BF4C] px-2 py-0.5 text-[11px] font-bold text-[#2C2830]">
                            Reward ready
                          </span>
                        )}
                        {redeemed > 0 && (
                          <span className="rounded-full bg-[#6B587C] px-2 py-0.5 text-[11px] font-semibold text-[#F8F7FA]">
                            {redeemed} redeemed ·{" "}
                            {redeemed * program.stamps_required} stamps
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-[#C5BCD0]">
                        {pass.customer_phone}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="mr-1 font-mono text-sm font-bold text-[#F8F7FA]">
                        {pass.current_stamps} / {program.stamps_required}
                      </span>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleAction(pass.id, "stamp")}
                        className="btn-3d-gold inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-extrabold disabled:opacity-60"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        +1 Stamp
                      </button>

                      {ready && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleAction(pass.id, "redeem")}
                          className="inline-flex items-center gap-1 rounded-full border border-[#6B587C] bg-[#6B587C] px-3.5 py-1.5 text-xs font-semibold text-[#F8F7FA] hover:bg-[#7A648D] disabled:opacity-60"
                        >
                          <Gift className="h-3.5 w-3.5 text-[#F3BF4C]" />
                          Redeem
                        </button>
                      )}

                      <Link
                        href={`/scan?q=${encodeURIComponent(pass.id)}`}
                        aria-label={`Open ${pass.customer_name} in scanner`}
                        className="rounded-full border border-[#6B587C]/60 bg-[#2C2830] p-1.5 text-[#F8F7FA] hover:bg-[#6B587C]"
                      >
                        <QrCode className="h-4 w-4 text-[#F3BF4C]" />
                      </Link>
                    </div>
                  </div>

                  {cooldownWarning && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#F3BF4C]/35 bg-[#F3BF4C]/12 px-3.5 py-2.5 text-xs text-[#F8F7FA]">
                      <span className="flex items-center gap-1.5 font-semibold">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#F3BF4C]" />
                        {cooldownWarning}
                      </span>
                      {role !== "staff" ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleAction(pass.id, "stamp", true)}
                          className="btn-3d-gold rounded-full px-3 py-1 text-[11px] font-extrabold disabled:opacity-60"
                        >
                          Stamp Anyway (Owner Override)
                        </button>
                      ) : (
                        <span className="text-[11px] font-semibold text-[#F3BF4C]">
                          Owner/Manager required to override
                        </span>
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
