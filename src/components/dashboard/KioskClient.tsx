"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { ArrowLeft, Check, Loader2, Plus, Sparkles } from "lucide-react";
import type { CustomerPass, LoyaltyProgram, Merchant } from "@/types/loyalty";
import { getContrastTextColor, normalizeHex } from "@/lib/colors";

interface KioskClientProps {
  merchant: Merchant;
  program: LoyaltyProgram;
  lanOrigin: string | null;
}

export function KioskClient({ merchant, program, lanOrigin }: KioskClientProps) {
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [stampedPass, setStampedPass] = useState<CustomerPass | null>(null);

  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => ""
  );
  const isLocal = origin.includes("localhost") || origin.includes("127.0.0.1");
  const baseUrl = (isLocal && lanOrigin ? lanOrigin : origin).replace(/\/+$/, "");
  const joinUrl = `${baseUrl}/join/${program.id}`;

  const bg = normalizeHex(merchant.brand_color);
  const fg = getContrastTextColor(bg);

  async function handleSelfStamp(e: FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setIsLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    setStampedPass(null);

    try {
      const lookupRes = await fetch(
        `/api/passes/lookup?q=${encodeURIComponent(query.trim())}`
      );
      const lookupData = (await lookupRes.json()) as {
        pass?: CustomerPass;
        error?: string;
      };
      if (!lookupRes.ok || !lookupData.pass) {
        throw new Error(lookupData.error || "Pass not found.");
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
      setStatusMsg(
        `Welcome back, ${stampData.pass.customer_name}! You now have ${stampData.pass.current_stamps}/${program.stamps_required} stamps.`
      );
      setQuery("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not stamp card.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <Link
        href="/dashboard/shop"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-950"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Shop Hub
      </Link>

      <div
        className="rounded-3xl p-6 text-center shadow-sm sm:p-8"
        style={{ backgroundColor: bg, color: fg }}
      >
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider">
          <Sparkles className="h-3.5 w-3.5" />
          Counter Tablet Mode
        </span>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
          {merchant.shop_name}
        </h1>
        <p className="mt-1 text-sm opacity-85">
          Collect {program.stamps_required} stamps to earn {program.reward_title}
        </p>

        <div className="mx-auto mt-6 inline-block rounded-3xl bg-white p-5 text-zinc-950 shadow-xl">
          <QRCodeSVG value={joinUrl} size={180} />
          <p className="mt-2 text-xs font-semibold text-zinc-600">
            New here? Scan to join
          </p>
        </div>
      </div>

      {/* Self Check-In Stamp Box */}
      <div className="rounded-3xl border border-zinc-200/80 bg-white p-6 shadow-2xs">
        <h2 className="text-base font-bold text-zinc-950">
          Already have a card? Stamp here
        </h2>
        <p className="mt-1 text-xs text-zinc-500">
          Enter your phone number or 6-character member code to add +1 stamp.
        </p>

        {errorMsg && (
          <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            {errorMsg}
          </div>
        )}

        {statusMsg && stampedPass && (
          <div className="mt-4 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
            <Check className="h-4 w-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        <form onSubmit={(e) => void handleSelfStamp(e)} className="mt-4 flex gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Phone number or code (e.g. F88B0F)"
            className="flex-1 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm outline-none focus:border-zinc-950 focus:bg-white"
          />
          <button
            type="submit"
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-zinc-950 px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            Stamp
          </button>
        </form>
      </div>
    </div>
  );
}
