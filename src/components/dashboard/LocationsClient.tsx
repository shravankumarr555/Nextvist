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
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [geofenceMessage, setGeofenceMessage] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [hitSlotLimit, setHitSlotLimit] = useState(false);

  // Edit Location Form
  const [editingLoc, setEditingLoc] = useState<StoreLocation | null>(null);
  const [editName, setEditName] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editReviewUrl, setEditReviewUrl] = useState("");
  const [editPin, setEditPin] = useState("");
  const [editLatitude, setEditLatitude] = useState("");
  const [editLongitude, setEditLongitude] = useState("");
  const [editGeofenceMessage, setEditGeofenceMessage] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }

  const mainLocation = locations[0] ?? null;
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
          latitude: latitude.trim() || null,
          longitude: longitude.trim() || null,
          geofenceMessage: geofenceMessage.trim() || null,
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
      setLatitude("");
      setLongitude("");
      setGeofenceMessage("");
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
    setEditLatitude(loc.latitude != null ? String(loc.latitude) : "");
    setEditLongitude(loc.longitude != null ? String(loc.longitude) : "");
    setEditGeofenceMessage(loc.geofence_message ?? "");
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
          latitude: editLatitude.trim() || null,
          longitude: editLongitude.trim() || null,
          geofenceMessage: editGeofenceMessage.trim() || null,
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

      {!multiStore.isMultiStoreEnabled ? (
        <>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#C5BCD0]">
              Store Location &amp; Wallet Geofencing
            </p>
            <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-[#F8F7FA]">
              {mainLocation?.name || shopName}
            </h1>
            <p className="mt-1 text-xs text-[#C5BCD0]">
              Set your shop&apos;s Latitude &amp; Longitude so Apple Wallet &amp;
              Google Wallet automatically alert customers on their lock screen
              when nearby.
            </p>
          </div>
        </>
      ) : (
        <>
          {/* Header + Sub-Nav Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#C5BCD0]">
                Multi-Store Management · {locations.length} of{" "}
                {multiStore.maxLocations} slots
              </p>
              <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-[#F8F7FA]">
                Locations &amp; Store IDs
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {role === "owner" && (
                <Link
                  href="/dashboard/team"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#6B587C]/60 bg-[#362F3D] px-4 py-2 text-xs font-bold text-[#F8F7FA] hover:bg-[#6B587C]"
                >
                  <Users className="h-3.5 w-3.5 text-[#F3BF4C]" />
                  Team Members
                </Link>
              )}

          {role === "owner" && !atLimit && (
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="btn-3d-gold inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold"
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

            <div className="sm:col-span-2 rounded-2xl border border-black/10 bg-white/75 p-3.5 space-y-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-zinc-700">
                  Wallet Geofencing (Optional Nearby Lock-Screen Alerts)
                </p>
                <p className="mt-0.5 text-[11px] text-zinc-500">
                  Open Google Maps → long-press your shop pin → copy the two
                  numbers.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                    Latitude
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    placeholder="e.g. 13.2957"
                    className="mt-1 w-full rounded-2xl border border-black/10 bg-white px-3.5 py-2 font-mono text-sm outline-none focus:border-zinc-950"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                    Longitude
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    placeholder="e.g. 77.5364"
                    className="mt-1 w-full rounded-2xl border border-black/10 bg-white px-3.5 py-2 font-mono text-sm outline-none focus:border-zinc-950"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                  Nearby Alert Text
                </label>
                <input
                  type="text"
                  maxLength={180}
                  value={geofenceMessage}
                  onChange={(e) => setGeofenceMessage(e.target.value)}
                  placeholder="You're near our store! Tap to collect a stamp."
                  className="mt-1 w-full rounded-2xl border border-black/10 bg-white px-3.5 py-2 text-sm outline-none focus:border-zinc-950"
                />
                <p className="mt-1 text-[11px] text-zinc-500">
                  Shown as lock-screen text on Apple Wallet. Google Wallet shows
                  nearby pass alerts automatically using Latitude/Longitude.
                </p>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isCreating}
              className="btn-3d-gold inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-extrabold disabled:opacity-60"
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
        </>
      )}

      {/* Locations List */}
      <div
        className={`grid gap-4 ${
          locations.length > 1 ? "sm:grid-cols-2" : "max-w-xl"
        }`}
      >
        {locations.map((loc) => {
          const stats = branchStats[loc.id] ?? { memberCount: 0, stampCount: 0 };
          const hasReviewUrl = Boolean(loc.google_review_url?.trim());

          return (
            <div
              key={loc.id}
              className="flex flex-col justify-between rounded-3xl border border-[#14213D]/10 bg-white p-5 shadow-2xs"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#6B587C] text-[#F3BF4C]">
                      <MapPin className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate text-base font-bold text-[#2C2830]">
                          {loc.name}
                        </h2>
                        {loc.is_default && (
                          <span className="rounded-full bg-[#6B587C]/15 px-2 py-0.5 text-[10px] font-bold text-[#6B587C] ring-1 ring-[#6B587C]/20">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-zinc-600">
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

                  {loc.latitude != null && loc.longitude != null && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                      <MapPin className="h-3 w-3 text-amber-600" />
                      Geofence active
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-black/10 pt-3.5">
                {role !== "staff" && (
                  <button
                    type="button"
                    onClick={() => startEdit(loc)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full border border-black/15 bg-zinc-100 px-4 py-2 text-xs font-bold text-zinc-900 hover:bg-zinc-200"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit Location &amp; Geofence
                  </button>
                )}

                <Link
                  href={`/kiosk/${encodeURIComponent(loc.store_code)}`}
                  className="btn-3d-gold inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold"
                >
                  <Tablet className="h-3.5 w-3.5" />
                  Launch Kiosk
                </Link>

                <Link
                  href={`/kiosk/${encodeURIComponent(loc.store_code)}`}
                  target="_blank"
                  aria-label={`Open ${loc.name} kiosk in new tab`}
                  className="inline-flex items-center justify-center rounded-full border border-[#6B587C]/30 bg-[#2C2830] p-2 text-[#F3BF4C] hover:bg-[#6B587C]"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {!multiStore.isMultiStoreEnabled && (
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
      )}

      {/* Edit Branch Modal */}
      {editingLoc && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-xs sm:items-center">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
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

              <div className="rounded-2xl border border-zinc-200 bg-zinc-50/80 p-3 space-y-2.5">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-zinc-700">
                    Wallet Geofencing (Optional)
                  </p>
                  <p className="mt-0.5 text-[11px] text-zinc-500">
                    Open Google Maps → long-press your shop pin → copy the two
                    numbers.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-600">
                      Latitude
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={editLatitude}
                      onChange={(e) => setEditLatitude(e.target.value)}
                      placeholder="e.g. 13.2957"
                      className="mt-1 w-full rounded-2xl border border-zinc-200 bg-white px-3 py-2 font-mono text-sm outline-none focus:border-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-600">
                      Longitude
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={editLongitude}
                      onChange={(e) => setEditLongitude(e.target.value)}
                      placeholder="e.g. 77.5364"
                      className="mt-1 w-full rounded-2xl border border-zinc-200 bg-white px-3 py-2 font-mono text-sm outline-none focus:border-zinc-950"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-600">
                    Nearby Alert Text
                  </label>
                  <input
                    type="text"
                    maxLength={180}
                    value={editGeofenceMessage}
                    onChange={(e) => setEditGeofenceMessage(e.target.value)}
                    placeholder="You're near our store! Tap to collect a stamp."
                    className="mt-1 w-full rounded-2xl border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-950"
                  />
                  <p className="mt-1 text-[11px] text-zinc-500">
                    Shown as lock-screen text on Apple Wallet. Google Wallet
                    shows nearby pass alerts automatically using
                    Latitude/Longitude.
                  </p>
                </div>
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
