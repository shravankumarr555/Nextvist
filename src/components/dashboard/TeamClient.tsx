"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Loader2,
  MapPin,
  ShieldCheck,
  Trash2,
  UserPlus,
} from "lucide-react";
import type {
  MerchantMultiStoreConfig,
  StoreLocation,
  StoreMember,
  StoreMemberRole,
} from "@/lib/multistore";
import { MultiStoreUpgradeCard } from "./MultiStoreUpgradeCard";

interface TeamClientProps {
  merchantId: string;
  shopName: string;
  userEmail: string;
  ownerName: string;
  role: StoreMemberRole;
  multiStore: MerchantMultiStoreConfig;
  locations: StoreLocation[];
  initialMembers: StoreMember[];
  razorpayKeyId: string;
}

export function TeamClient({
  merchantId,
  shopName,
  userEmail,
  ownerName,
  role,
  multiStore,
  locations,
  initialMembers,
  razorpayKeyId,
}: TeamClientProps) {
  const router = useRouter();
  const [members, setMembers] = useState<StoreMember[]>(initialMembers);
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"manager" | "staff">("staff");
  const [locationId, setLocationId] = useState<string>("");
  const [isInviting, setIsInviting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }

  if (!multiStore.isMultiStoreEnabled) {
    return (
      <MultiStoreUpgradeCard
        merchantId={merchantId}
        shopName={shopName}
        userEmail={userEmail}
        ownerName={ownerName}
        razorpayKeyId={razorpayKeyId}
        isAlreadyEnabled={false}
        currentMaxLocations={multiStore.maxLocations}
        currentCount={locations.length}
      />
    );
  }

  if (role !== "owner") {
    return (
      <div className="rounded-3xl border border-black/10 bg-[#F4F2ED] p-6 text-center shadow-2xs">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1C1917] text-[#A3E635]">
          <ShieldCheck className="h-6 w-6" />
        </span>
        <h1 className="mt-4 text-xl font-bold text-zinc-950">
          Signed in as {role === "manager" ? "Branch Manager" : "Store Staff"}
        </h1>
        <p className="mt-1.5 text-sm text-zinc-600">
          Only the shop owner can invite or remove team members.
        </p>
        <Link
          href="/scan"
          className="mt-5 inline-flex rounded-full bg-zinc-950 px-5 py-2.5 text-xs font-bold text-white"
        >
          Open Scanner
        </Link>
      </div>
    );
  }

  async function handleInvite(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    setIsInviting(true);

    try {
      const res = await fetch("/api/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          role: inviteRole,
          locationId: locationId || null,
        }),
      });

      const rawText = await res.text();
      let data: {
        ok?: boolean;
        authError?: string | null;
        userId?: string | null;
        error?: string;
        message?: string;
        inviteSent?: boolean;
        alreadyRegistered?: boolean;
        authUserExists?: boolean;
        inviteStatus?: number | null;
        inviteCode?: string | null;
        keySource?: string;
        member?: StoreMember;
      } = {};

      if (rawText) {
        try {
          data = JSON.parse(rawText) as typeof data;
        } catch {
          data = { error: rawText, authError: rawText };
        }
      }

      if (data.member) {
        setMembers((prev) => [
          ...prev.filter(
            (m) => m.email.toLowerCase() !== data.member!.email.toLowerCase()
          ),
          data.member!,
        ]);
        setEmail("");
        router.refresh();
      }

      if (!res.ok || data.ok === false || data.authError) {
        console.error("[TeamClient] Invite API error:", {
          httpStatus: res.status,
          ...data,
        });
        const statusPart = data.inviteStatus ?? res.status;
        const codePart = data.inviteCode ? ` [${data.inviteCode}]` : "";
        const sourcePart = data.keySource ? ` · key: ${data.keySource}` : "";
        const exactText =
          data.authError ||
          data.message ||
          data.error ||
          "Could not send invite email.";
        throw new Error(
          `authError (HTTP ${statusPart}${codePart}${sourcePart}): ${exactText}`
        );
      }

      const feedback =
        data.message ||
        `Invite email sent to ${data.member?.email ?? email.trim()} (userId: ${data.userId ?? "created"}).`;
      setNoticeMsg(feedback);
      flash(feedback);
    } catch (err) {
      console.error("[TeamClient] Send Invite failed:", err);
      setErrorMsg(err instanceof Error ? err.message : "Invite failed.");
    } finally {
      setIsInviting(false);
    }
  }

  async function handleRemove(memberId: string) {
    try {
      const res = await fetch(
        `/api/team?memberId=${encodeURIComponent(memberId)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setMembers((prev) => prev.filter((m) => m.id !== memberId));
        flash("Team member removed");
        router.refresh();
      }
    } catch {
      // Ignore
    }
  }

  function getLocationLabel(locId: string | null) {
    if (!locId) return "All Locations";
    const found = locations.find((l) => l.id === locId);
    return found ? `${found.name} (${found.store_code})` : "Specific branch";
  }

  return (
    <div className="space-y-5">
      {toast && (
        <div className="fixed right-4 top-20 z-50 rounded-full bg-zinc-950 px-4 py-2 text-xs font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Team &amp; Role Access
          </p>
          <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-zinc-950">
            Team Members
          </h1>
        </div>

        <Link
          href="/dashboard/locations"
          className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-[#F4F2ED] px-4 py-2 text-xs font-bold text-zinc-900 hover:bg-white"
        >
          <MapPin className="h-3.5 w-3.5" />
          Locations ({locations.length}/{multiStore.maxLocations})
        </Link>
      </div>

      {/* Invite Form */}
      <form
        onSubmit={(e) => void handleInvite(e)}
        className="rounded-3xl border border-black/10 bg-[#F4F2ED] p-5 shadow-2xs space-y-4"
      >
        <div className="flex items-center gap-2">
          <UserPlus className="h-4 w-4 text-zinc-700" />
          <h2 className="text-base font-bold text-zinc-950">
            Invite Staff or Manager
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600">
              Staff Email *
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="cashier@shop.com"
              className="mt-1.5 w-full rounded-2xl border border-black/10 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-zinc-950"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600">
              Role
            </label>
            <select
              value={inviteRole}
              onChange={(e) =>
                setInviteRole(
                  e.target.value === "manager" ? "manager" : "staff"
                )
              }
              className="mt-1.5 w-full rounded-2xl border border-black/10 bg-white px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-zinc-950"
            >
              <option value="staff">Staff (Stamp &amp; Redeem only)</option>
              <option value="manager">
                Manager (Stamps, Overrides &amp; Kiosk)
              </option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600">
              Assigned Branch
            </label>
            <select
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              className="mt-1.5 w-full rounded-2xl border border-black/10 bg-white px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-zinc-950"
            >
              <option value="">All Locations</option>
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name} ({loc.store_code})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-zinc-500">
            Staff sign in at <code>/login</code> with this email to access their
            assigned branch.
          </p>

          <button
            type="submit"
            disabled={isInviting}
            className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-[#A3E635] px-5 py-2.5 text-xs font-extrabold text-[#141413] shadow-2xs hover:bg-[#bef264] disabled:opacity-60"
          >
            {isInviting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Send Invite
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700"
          >
            {errorMsg}
          </div>
        )}

        {noticeMsg && (
          <div
            role="status"
            className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800"
          >
            {noticeMsg}
          </div>
        )}
      </form>

      {/* Members List */}
      <div className="rounded-3xl border border-black/10 bg-[#F4F2ED] p-5 shadow-2xs">
        <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-500">
          Shop Access ({members.length + 1})
        </h2>

        <div className="mt-3 divide-y divide-black/10">
          {/* Owner Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
            <div>
              <p className="text-sm font-bold text-zinc-950">{userEmail}</p>
              <p className="text-xs text-zinc-500">
                Owner · Full access across all locations
              </p>
            </div>
            <span className="rounded-full bg-[#1C1917] px-3 py-1 text-[11px] font-bold text-[#A3E635]">
              Owner
            </span>
          </div>

          {members.map((m) => (
            <div
              key={m.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3.5"
            >
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-bold text-zinc-950">{m.email}</p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      m.status === "active"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {m.status}
                  </span>
                </div>
                <p className="text-xs text-zinc-500">
                  {m.role === "manager" ? "Manager" : "Staff"} ·{" "}
                  {getLocationLabel(m.location_id)}
                </p>
              </div>

              <button
                type="button"
                onClick={() => void handleRemove(m.id)}
                aria-label={`Remove ${m.email}`}
                className="inline-flex items-center gap-1 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
