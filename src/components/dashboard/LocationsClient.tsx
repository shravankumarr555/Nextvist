"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Sparkles,
  Tablet,
  Users,
  X,
} from "lucide-react";
import type {
  BranchMiniStats,
  MerchantMultiStoreConfig,
  StoreLocation,
  StoreMemberRole,
} from "@/lib/multistore";
import { MultiStoreUpgradeCard } from "./MultiStoreUpgradeCard";

interface LocationsClientProps {
  merchantId: string;
  shopName: string;
  userEmail: string;
  ownerName: string;
  role: StoreMemberRole;
  multiStore: MerchantMultiStoreConfig;
  initialLocations: StoreLocation[];
  branchStats?: Record<string, BranchMiniStats>;
  razorpayKeyId: string;
}

export function LocationsClient({
  merchantId,
  shopName,
  userEmail,
  ownerName,
  role,
  multiStore,
  initialLocations,
  branchStats = {},
  razorpayKeyId,
}: LocationsClientProps) {
  const router = useRouter();
  const [locations, setLocations] = useState<StoreLocation[]>(initialLocations);
  const [showAddForm, setShowAddForm] = useState(false);

  // Add Location Form
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [googleReviewUrl, setGoogleReviewUrl] = useState("");
  const [kioskPin, setKioskPin] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [hitSlotLimit, setHitSlotLimit] = useState(false);

  // Edit Location Form
  const [editingLoc, setEditingLoc] = useState<StoreLocation | null>(null);
  const [editName, setEditName] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editReviewUrl, setEditReviewUrl] = useState("");
  const [editPin, setEditPin] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }

  if (!multiStore.isMultiStoreEnabled) {
    return (
      <div className="space-y-4">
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
      </div>
    );
  }

  const atLimit = locations.length >= multiStore.maxLocations;

  async function handleCopyCode(storeCode: string) {
    try {
      await navigator.clipboard.writeText(storeCode);
      setCopiedCode(storeCode);
      setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      // Ignore
    }
  }

  async function handleAddLocation(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setHitSlotLimit(false);
    setIsCreating(true);

    try {
      const res = await fetch("/api/locations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          address: address.trim(),
          googleReviewUrl: googleReviewUrl.trim(),
          kioskPin: kioskPin.trim(),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        code?: string;
        location?: StoreLocation;
      };
      if (!res.ok || !data.location) {
        if (data.code === "STORE_LIMIT_REACHED") {
          setHitSlotLimit(true);
        }
        throw new Error(data.error || "Could not create branch.");
      }

      setLocations((prev) => [...prev, data.location!]);
      setName("");
      setAddress("");
      setGoogleReviewUrl("");
      setKioskPin("");
      setShowAddForm(false);
      flash(`Branch "${data.location.name}" (${data.location.store_code}) added`);
      router.refresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not add branch.");
    } finally {
      setIsCreating(false);
    }
  }

  function startEdit(loc: StoreLocation) {
    setEditingLoc(loc);
    setEditName(loc.name);
    setEditAddress(loc.address ?? "");
    setEditReviewUrl(loc.google_review_url ?? "");
    setEditPin(loc.kiosk_pin ?? "");
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingLoc) return;
    setIsSavingEdit(true);
    try {
      const res = await fetch("/api/locations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locationId: editingLoc.id,
          name: editName.trim(),
          address: editAddress.trim(),
          googleReviewUrl: editReviewUrl.trim(),
          kioskPin: editPin.trim(),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        location?: StoreLocation;
      };
      if (!res.ok || !data.location) {
        throw new Error(data.error || "Failed to update branch.");
      }
      setLocations((prev) =>
        prev.map((l) => (l.id === data.location!.id ? data.location! : l))
      );
      setEditingLoc(null);
      flash("Branch updated");
      router.refresh();
    } catch (err) {
      flash(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setIsSavingEdit(false);
    }
  }

  return (
    <div className="space-y-5">
      {toast && (
        <div className="fixed right-4 top-20 z-50 rounded-full bg-zinc-950 px-4 py-2 text-xs font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}

      {/* Header + Sub-Nav Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Multi-Store Management · {locations.length} of {multiStore.maxLocations} slots
          </p>
          <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-zinc-950">
            Locations &amp; Store IDs
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {role === "owner" && (
            <Link
              href="/dashboard/team"
              className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-[#F4F2ED] px-4 py-2 text-xs font-bold text-zinc-900 hover:bg-white"
            >
              <Users className="h-3.5 w-3.5" />
              Team Members
            </Link>
          )}

          {role === "owner" && !atLimit && (
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/15 bg-[#A3E635] px-4 py-2 text-xs font-extrabold text-[#141413] shadow-2xs hover:bg-[#bef264]"
            >
              <Plus className="h-4 w-4" />
              Add Location
            </button>
          )}
        </div>
      </div>

      {/* Add Location Form */}
      {showAddForm && role === "owner" && (
        <form
          onSubmit={(e) => void handleAddLocation(e)}
          className="rounded-3xl border border-black/10 bg-[#F4F2ED] p-5 shadow-2xs space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-zinc-950">
              Add New Store Branch
            </h2>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-full p-1 text-zinc-400 hover:bg-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {formError && (
            <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
              {formError}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600">
                Branch Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Indiranagar Branch"
                className="mt-1.5 w-full rounded-2xl border border-black/10 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-zinc-950"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600">
                Address or Plus Code
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="100 Feet Road, Indiranagar"
                className="mt-1.5 w-full rounded-2xl border border-black/10 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-zinc-950"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600">
                Branch Google Review Link
              </label>
              <input
                type="text"
                value={googleReviewUrl}
                onChange={(e) => setGoogleReviewUrl(e.target.value)}
                placeholder="https://g.page/r/... or https://maps.app.goo.gl/..."
                className="mt-1.5 w-full rounded-2xl border border-black/10 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-zinc-950"
              />
              <p className="mt-1 text-[11px] text-zinc-500">
                Open Google Maps → Share your shop → Copy link &amp; paste here.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600">
                Branch Kiosk Exit PIN (4 digits)
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={kioskPin}
                onChange={(e) =>
                  setKioskPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                }
                placeholder="e.g. 4820"
                className="mt-1.5 w-full rounded-2xl border border-black/10 bg-white px-3.5 py-2.5 font-mono text-sm tracking-widest outline-none focus:border-zinc-950"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isCreating}
              className="inline-flex items-center gap-2 rounded-full bg-[#1C1917] px-5 py-2.5 text-xs font-bold text-white hover:bg-black disabled:opacity-60"
            >
              {isCreating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Create Branch &amp; Generate Store ID
            </button>
          </div>
        </form>
      )}

      {/* Limit Reached Upgrade Prompt */}
      {role === "owner" && (atLimit || hitSlotLimit) && (
        <MultiStoreUpgradeCard
          merchantId={merchantId}
          shopName={shopName}
          userEmail={userEmail}
          ownerName={ownerName}
          razorpayKeyId={razorpayKeyId}
          isAlreadyEnabled
          currentMaxLocations={multiStore.maxLocations}
          currentCount={locations.length}
          compact
        />
      )}

      {/* Locations List */}
      <div className="grid gap-4 sm:grid-cols-2">
        {locations.map((loc) => {
          const stats = branchStats[loc.id] ?? { memberCount: 0, stampCount: 0 };
          const hasReviewUrl = Boolean(loc.google_review_url?.trim());

          return (
            <div
              key={loc.id}
              className="flex flex-col justify-between rounded-3xl border border-black/10 bg-[#F4F2ED] p-5 shadow-2xs"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1C1917] text-[#A3E635]">
                      <MapPin className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate text-base font-bold text-zinc-950">
                          {loc.name}
                        </h2>
                        {loc.is_default && (
                          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-zinc-600 ring-1 ring-black/10">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-zinc-500">
                        {loc.address || "No address set"}
                      </p>
                    </div>
                  </div>

                  {role !== "staff" && (
                    <button
                      type="button"
                      onClick={() => startEdit(loc)}
                      className="shrink-0 rounded-full p-1.5 text-zinc-500 hover:bg-white hover:text-zinc-950"
                      aria-label={`Edit ${loc.name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Live Branch Mini-Stats */}
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-2xl border border-black/10 bg-white/80 px-3 py-2">
                    <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                      <Users className="h-3 w-3" />
                      Members
                    </p>
                    <p className="mt-0.5 font-mono text-base font-extrabold text-zinc-950">
                      {stats.memberCount}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-black/10 bg-white/80 px-3 py-2">
                    <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                      <Sparkles className="h-3 w-3" />
                      Stamps
                    </p>
                    <p className="mt-0.5 font-mono text-base font-extrabold text-zinc-950">
                      {stats.stampCount}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyCode(loc.store_code)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 py-1 font-mono text-xs font-extrabold text-zinc-950 hover:bg-zinc-100"
                  >
                    <span>Store ID: {loc.store_code}</span>
                    {copiedCode === loc.store_code ? (
                      <Check className="h-3 w-3 text-emerald-600" />
                    ) : (
                      <Copy className="h-3 w-3 text-zinc-400" />
                    )}
                  </button>

                  <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-600 ring-1 ring-black/5">
                    <KeyRound className="h-3 w-3" />
                    {loc.kiosk_pin ? "Branch PIN set" : "Uses main PIN"}
                  </span>

                  {hasReviewUrl ? (
                    <a
                      href={loc.google_review_url!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                    >
                      <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                      Google Review verified
                    </a>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/70 px-2.5 py-1 text-[11px] font-medium text-zinc-500 ring-1 ring-black/5">
                      Review link not set
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-5 flex items-center gap-2 border-t border-black/10 pt-3.5">
                <Link
                  href={`/kiosk/${encodeURIComponent(loc.store_code)}`}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#1C1917] px-4 py-2 text-xs font-bold text-[#A3E635] hover:bg-black"
                >
                  <Tablet className="h-3.5 w-3.5" />
                  Launch Kiosk
                </Link>

                <Link
                  href={`/kiosk/${encodeURIComponent(loc.store_code)}`}
                  target="_blank"
                  aria-label={`Open ${loc.name} kiosk in new tab`}
                  className="inline-flex items-center justify-center rounded-full border border-black/10 bg-white p-2 text-zinc-700 hover:bg-zinc-100"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {/* Edit Branch Modal */}
      {editingLoc && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-xs sm:items-center">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-zinc-950">
                Edit {editingLoc.name} ({editingLoc.store_code})
              </h3>
              <button
                type="button"
                onClick={() => setEditingLoc(null)}
                className="rounded-full p-1 text-zinc-400 hover:bg-zinc-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleSaveEdit(e)}
              className="mt-4 space-y-3.5"
            >
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-600">
                  Branch Name
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="mt-1 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-950 focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-600">
                  Address / Plus Code
                </label>
                <input
                  type="text"
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  className="mt-1 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-950 focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-600">
                  Branch Google Review Link
                </label>
                <input
                  type="text"
                  value={editReviewUrl}
                  onChange={(e) => setEditReviewUrl(e.target.value)}
                  placeholder="https://g.page/r/... or https://search.google.com/local/writereview?placeid=..."
                  className="mt-1 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-950 focus:bg-white"
                />
                <p className="mt-1 text-[11px] text-zinc-500">
                  Open Google Maps → Share your shop → Copy link &amp; paste here.
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-600">
                  Branch Kiosk PIN (4 digits, optional)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={editPin}
                  onChange={(e) =>
                    setEditPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                  }
                  placeholder="Leave blank to use main PIN"
                  className="mt-1 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 font-mono text-sm tracking-widest outline-none focus:border-zinc-950 focus:bg-white"
                />
              </div>

              <button
                type="submit"
                disabled={isSavingEdit}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-zinc-950 py-3 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
              >
                {isSavingEdit && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Branch
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
