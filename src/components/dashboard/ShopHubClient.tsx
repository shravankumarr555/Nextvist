"use client";

import {
  useEffect,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Check,
  CreditCard,
  Download,
  Loader2,
  LogOut,
  MapPin,
  Pencil,
  QrCode,
  Smartphone,
  Star,
  Tablet,
  User,
  UserPlus,
  Users,
  X,
} from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}
import type { MerchantMetadata } from "@/lib/merchant-data";
import type {
  MerchantMultiStoreConfig,
  StoreMemberRole,
} from "@/lib/multistore";
import type { LoyaltyProgram, Merchant } from "@/types/loyalty";

interface ShopHubClientProps {
  merchant: Merchant;
  program: LoyaltyProgram;
  userEmail: string;
  initialMetadata: MerchantMetadata;
  totalStampsUsed: number;
  initialEditingDetails?: boolean;
  multiStore: MerchantMultiStoreConfig;
  locationsCount: number;
  membersCount: number;
  role: StoreMemberRole;
}

export function ShopHubClient({
  merchant,
  program,
  userEmail,
  initialMetadata,
  totalStampsUsed,
  initialEditingDetails = false,
  multiStore,
  locationsCount,
  membersCount,
  role,
}: ShopHubClientProps) {
  const router = useRouter();

  const [address, setAddress] = useState(initialMetadata.address);
  const [hours, setHours] = useState(initialMetadata.hours);
  const [kioskPin, setKioskPin] = useState(initialMetadata.kioskPin || "");
  const [editingDetails, setEditingDetails] = useState(initialEditingDetails);
  const [savingDetails, setSavingDetails] = useState(false);

  const [referralEnabled, setReferralEnabled] = useState(
    initialMetadata.referralEnabled
  );
  const [referralBonus, setReferralBonus] = useState(
    initialMetadata.referralBonusStamps
  );
  const [savingReferral, setSavingReferral] = useState(false);

  const [showGuidesModal, setShowGuidesModal] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isPromptingInstall, setIsPromptingInstall] = useState(false);
  const [installStatus, setInstallStatus] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const isStandalone = useSyncExternalStore(
    () => () => {},
    () =>
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone),
    () => false
  );

  useEffect(() => {
    function handleBeforeInstallPrompt(e: Event) {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    }
    function handleAppInstalled() {
      setDeferredPrompt(null);
      setInstallStatus("Installed!");
    }
    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  async function handleInstallApp() {
    if (!deferredPrompt) return;
    setIsPromptingInstall(true);
    setInstallStatus(null);
    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      setInstallStatus(
        outcome === "accepted" ? "Installed!" : "Install dismissed"
      );
    } catch {
      setInstallStatus("Install dismissed");
    } finally {
      setIsPromptingInstall(false);
    }
  }

  const ownerDisplay =
    initialMetadata.ownerName || userEmail.split("@")[0] || "Owner";
  const ownerInitial = ownerDisplay.slice(0, 1).toUpperCase();

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  }

  async function handleSaveDetails(e: FormEvent) {
    e.preventDefault();
    setSavingDetails(true);
    try {
      const res = await fetch("/api/merchants/metadata", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          address,
          hours,
          ...(kioskPin.replace(/\D/g, "").length === 4
            ? { kioskPin: kioskPin.replace(/\D/g, "").slice(0, 4) }
            : {}),
        }),
      });
      if (!res.ok) throw new Error("Could not save details.");
      setEditingDetails(false);
      flash("Address and hours saved");
    } catch (err) {
      flash(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSavingDetails(false);
    }
  }

  async function handleToggleReferral(nextEnabled: boolean, nextBonus = referralBonus) {
    setReferralEnabled(nextEnabled);
    setReferralBonus(nextBonus);
    setSavingReferral(true);
    try {
      const res = await fetch("/api/merchants/metadata", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          referralEnabled: nextEnabled,
          referralBonusStamps: nextBonus,
        }),
      });
      if (res.ok) {
        flash(
          nextEnabled
            ? `Bring a friend enabled (+${nextBonus} stamp)`
            : "Bring a friend paused"
        );
      }
    } finally {
      setSavingReferral(false);
    }
  }

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="space-y-5">
      {toast && (
        <div className="fixed right-4 top-20 z-50 rounded-full bg-zinc-950 px-4 py-2 text-xs font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}

      {/* Shop Details Banner */}
      <div className="rounded-3xl border border-black/10 bg-[#F4F2ED] p-6 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center rounded-full bg-zinc-100 px-3 py-1 text-[11px] font-semibold text-zinc-700">
              {initialMetadata.category || "Local shop"}
            </span>
            <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-zinc-950">
              {merchant.shop_name}
            </h1>
            <p className="mt-1 text-sm text-zinc-600">
              {address || hours ? (
                <span>
                  {address || "No address added"}
                  {hours ? ` · ${hours}` : ""}
                </span>
              ) : (
                "Add your address and hours."
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setEditingDetails((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-100"
          >
            <Pencil className="h-3.5 w-3.5" />
            {editingDetails ? "Cancel" : "Edit"}
          </button>
        </div>

        {editingDetails && (
          <form
            onSubmit={(e) => void handleSaveDetails(e)}
            className="mt-5 grid gap-3 border-t border-zinc-100 pt-5 sm:grid-cols-2"
          >
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-600">
                Shop address
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="100 Feet Road, Indiranagar, Bengaluru"
                className="mt-1.5 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-950 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-600">
                Opening hours
              </label>
              <input
                type="text"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                placeholder="Mon–Sun · 8am – 9pm"
                className="mt-1.5 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-950 focus:bg-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-600">
                Counter tablet exit PIN (4 digits)
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={kioskPin}
                onChange={(e) =>
                  setKioskPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                }
                placeholder="Set 4-digit PIN"
                className="mt-1.5 w-full max-w-xs rounded-2xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm font-mono tracking-widest outline-none focus:border-zinc-950 focus:bg-white"
              />
            </div>

            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={savingDetails}
                className="inline-flex items-center gap-2 rounded-full bg-zinc-950 px-5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
              >
                {savingDetails && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save shop details
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Bento Grid Tiles */}
      <div className="grid gap-4 sm:grid-cols-2">
        {/* Reviews */}
        <Link
          href="/dashboard/reviews"
          className="flex flex-col justify-between rounded-3xl border border-black/10 bg-[#F4F2ED] p-5 shadow-2xs transition-colors hover:border-black/20 hover:bg-white"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
              <Star className="h-5 w-5" />
            </span>
            <ArrowRight className="h-4 w-4 text-zinc-400" />
          </div>
          <div className="mt-4">
            <h2 className="text-base font-bold text-zinc-950">Reviews</h2>
            <p className="mt-1 text-xs text-zinc-500">
              What customers say about their visit.
            </p>
          </div>
        </Link>

        {/* Posters and stories */}
        <Link
          href="/dashboard/posters"
          className="flex flex-col justify-between rounded-3xl border border-black/10 bg-[#F4F2ED] p-5 shadow-2xs transition-colors hover:border-black/20 hover:bg-white"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-zinc-950 text-white">
              <QrCode className="h-5 w-5" />
            </span>
            <ArrowRight className="h-4 w-4 text-zinc-400" />
          </div>
          <div className="mt-4">
            <h2 className="text-base font-bold text-zinc-950">
              Posters and stories
            </h2>
            <p className="mt-1 text-xs text-zinc-500">
              Print counter A4/A5/table tents &amp; Instagram story PNGs.
            </p>
          </div>
        </Link>

        {/* Counter tablet */}
        <Link
          href="/dashboard/kiosk"
          className="flex flex-col justify-between rounded-3xl border border-black/10 bg-[#F4F2ED] p-5 shadow-2xs transition-colors hover:border-black/20 hover:bg-white"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-700">
              <Tablet className="h-5 w-5" />
            </span>
            <ArrowRight className="h-4 w-4 text-zinc-400" />
          </div>
          <div className="mt-4">
            <h2 className="text-base font-bold text-zinc-950">
              Counter tablet
            </h2>
            <p className="mt-1 text-xs text-zinc-500">
              Customers stamp their own card.
            </p>
          </div>
        </Link>

        {/* Bring a friend */}
        <div className="flex flex-col justify-between rounded-3xl border border-black/10 bg-[#F4F2ED] p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
              <UserPlus className="h-5 w-5" />
            </span>

            <button
              type="button"
              disabled={savingReferral}
              onClick={() => void handleToggleReferral(!referralEnabled)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                referralEnabled
                  ? "bg-emerald-600 text-white"
                  : "bg-zinc-200 text-zinc-700"
              }`}
            >
              {referralEnabled ? "On" : "Off"}
            </button>
          </div>

          <div className="mt-4">
            <h2 className="text-base font-bold text-zinc-950">
              Bring a friend
            </h2>
            <p className="mt-1 text-xs text-zinc-500">
              {referralEnabled
                ? `On. Both get +${referralBonus} bonus stamp${
                    referralBonus > 1 ? "s" : ""
                  }.`
                : "Paused. Turn on to reward referrals."}
            </p>

            {referralEnabled && (
              <div className="mt-3 flex items-center gap-1.5">
                {[1, 2].map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => void handleToggleReferral(true, b)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      referralBonus === b
                        ? "bg-zinc-950 text-white"
                        : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
                    }`}
                  >
                    +{b} stamp{b > 1 ? "s" : ""}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Team */}
        <Link
          href="/dashboard/team"
          className="flex flex-col justify-between rounded-3xl border border-black/10 bg-[#F4F2ED] p-5 text-left shadow-2xs transition-colors hover:border-black/20 hover:bg-white"
        >
          <div className="flex w-full items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-950 text-sm font-bold text-white">
              {ownerInitial}
            </span>
            <Users className="h-4 w-4 text-zinc-400" />
          </div>
          <div className="mt-4">
            <h2 className="text-base font-bold text-zinc-950">Team</h2>
            <p className="mt-1 text-xs text-zinc-500">
              {multiStore.isMultiStoreEnabled
                ? `${membersCount + 1} member${
                    membersCount === 0 ? "" : "s"
                  } · Roles & branches`
                : "Multi-store & staff logins"}
            </p>
          </div>
        </Link>

        {/* Locations */}
        <Link
          href="/dashboard/locations"
          className="flex flex-col justify-between rounded-3xl border border-black/10 bg-[#F4F2ED] p-5 shadow-2xs transition-colors hover:border-black/20 hover:bg-white"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-800">
              <MapPin className="h-5 w-5" />
            </span>
            <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-600">
              {multiStore.isMultiStoreEnabled
                ? `${locationsCount}/${multiStore.maxLocations} slots`
                : "Active"}
            </span>
          </div>
          <div className="mt-4">
            <h2 className="text-base font-bold text-zinc-950">Locations</h2>
            <p className="mt-1 truncate text-xs text-zinc-500">
              {multiStore.isMultiStoreEnabled
                ? `${locationsCount} branch${locationsCount === 1 ? "" : "es"} · Store IDs`
                : `1 Main shop${address ? ` · ${address}` : ""}`}
            </p>
          </div>
        </Link>
      </div>

      {/* Bottom Utility Row (4 compact tiles) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-black/10 bg-[#F4F2ED] p-4 shadow-2xs">
          <User className="h-4 w-4 text-zinc-600" />
          <p className="mt-2.5 text-xs font-bold text-zinc-950">Your account</p>
          <p className="mt-0.5 truncate text-[11px] text-zinc-500">
            {ownerDisplay}
          </p>
          <p className="truncate text-[10px] text-zinc-400">{userEmail}</p>
          <Link
            href="/reset-password"
            className="mt-1.5 inline-block text-[10px] font-bold text-zinc-700 underline hover:text-zinc-950"
          >
            Change password
          </Link>
        </div>

        {role === "owner" && (
          <Link
            href="/dashboard/billing"
            className="rounded-2xl border border-black/10 bg-[#F4F2ED] p-4 shadow-2xs transition-colors hover:border-black/20 hover:bg-white"
          >
            <CreditCard className="h-4 w-4 text-zinc-600" />
            <p className="mt-2.5 text-xs font-bold text-zinc-950">
              Plan &amp; billing
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-500">
              {initialMetadata.billing?.plan === "unlimited"
                ? "Unlimited plan active"
                : `Starter, ${totalStampsUsed} of 100 free stamps used`}
            </p>
          </Link>
        )}

        <button
          type="button"
          onClick={() => setShowGuidesModal(true)}
          className="rounded-2xl border border-black/10 bg-[#F4F2ED] p-4 text-left shadow-2xs transition-colors hover:border-black/20 hover:bg-white"
        >
          <BookOpen className="h-4 w-4 text-zinc-600" />
          <p className="mt-2.5 text-xs font-bold text-zinc-950">
            How-to guides
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-500">
            Every step, with the real screens
          </p>
        </button>

        <button
          type="button"
          onClick={() => setShowInstallModal(true)}
          className="rounded-2xl border border-black/10 bg-[#F4F2ED] p-4 text-left shadow-2xs transition-colors hover:border-black/20 hover:bg-white"
        >
          <Smartphone className="h-4 w-4 text-zinc-500" />
          <p className="mt-2.5 text-xs font-bold text-zinc-950">
            Install the app
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-500">
            It opens straight to the scanner. Nothing to download.
          </p>
        </button>
      </div>

      {/* Sign out */}
      <div className="pt-2 text-center">
        <button
          type="button"
          onClick={() => void handleSignOut()}
          className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-[#C5BCD0] transition-colors hover:bg-[#6B587C]/35 hover:text-[#F8F7FA]"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out ({program.stamps_required} stamps → {program.reward_title})
        </button>
      </div>

      {/* How-to Guides Modal */}
      {showGuidesModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-xs sm:items-center">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-zinc-950">
                How NextVisit works
              </h3>
              <button
                type="button"
                onClick={() => setShowGuidesModal(false)}
                className="rounded-full p-1 text-zinc-400 hover:bg-zinc-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <ol className="mt-4 space-y-3 text-sm text-zinc-600">
              <li>
                <strong>1. Print your counter QR:</strong> Open{" "}
                <Link href="/dashboard/posters" className="underline">
                  Posters &amp; stories
                </Link>{" "}
                and place an A5 or Table tent poster by the till.
              </li>
              <li>
                <strong>2. Customer joins in 10 seconds:</strong> They scan
                with their phone camera, enter name &amp; phone, and save to
                Apple or Google Wallet.
              </li>
              <li>
                <strong>3. Stamp at checkout:</strong> Tap the bottom{" "}
                <strong>Stamp</strong> button to scan their pass QR or search
                their phone/code and tap <strong>+1 Stamp</strong>.
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowGuidesModal(false)}
              className="mt-5 w-full rounded-full bg-zinc-950 py-3 text-sm font-semibold text-white"
            >
              Close guide
            </button>
          </div>
        </div>
      )}

      {/* Install the App PWA Modal */}
      {showInstallModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-xs sm:items-center">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-zinc-950">
                Install the scanner app
              </h3>
              <button
                type="button"
                onClick={() => setShowInstallModal(false)}
                className="rounded-full p-1 text-zinc-400 hover:bg-zinc-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-2 text-sm text-zinc-600">
              It opens straight to the scanner. Nothing to download from the App
              Store or Play Store.
            </p>

            {isStandalone ? (
              <div className="mt-4 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-800">
                <Check className="h-4 w-4 shrink-0 text-emerald-600" />
                Installed! NextVisit is running as an app on this device.
              </div>
            ) : deferredPrompt ? (
              <div className="mt-4 rounded-2xl border border-black/10 bg-[#F7F6F2] p-3.5 text-xs text-zinc-700">
                Tap <strong>Install App</strong> below to add the Scanner icon
                directly to your home screen or desktop.
              </div>
            ) : (
              <div className="mt-4 space-y-2.5 rounded-2xl bg-[#F7F6F2] p-4 text-xs text-zinc-700">
                <p>
                  <strong>iPhone (Safari):</strong> Open <code>/scan</code> →
                  tap the <strong>Share</strong> icon → tap{" "}
                  <strong>Add to Home Screen</strong>.
                </p>
                <p>
                  <strong>Android (Chrome):</strong> Open <code>/scan</code> →
                  tap the <strong>⋮ menu</strong> → tap{" "}
                  <strong>Add to Home screen</strong> /{" "}
                  <strong>Install app</strong>.
                </p>
              </div>
            )}

            {installStatus && !isStandalone && (
              <p className="mt-3 rounded-2xl border border-black/10 bg-[#F4F2ED] px-3.5 py-2 text-xs font-semibold text-zinc-800">
                {installStatus}
              </p>
            )}

            <div className="mt-5 flex flex-wrap gap-2">
              {deferredPrompt && !isStandalone ? (
                <>
                  <button
                    type="button"
                    disabled={isPromptingInstall}
                    onClick={() => void handleInstallApp()}
                    className="btn-3d-gold inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-5 py-3 text-sm font-extrabold disabled:opacity-60"
                  >
                    {isPromptingInstall ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Download className="h-4 w-4" />
                    )}
                    Install App
                  </button>
                  <Link
                    href="/scan"
                    className="rounded-full border border-zinc-200 px-4 py-3 text-center text-sm font-semibold text-zinc-800 hover:bg-zinc-50"
                  >
                    Open Scanner now
                  </Link>
                </>
              ) : (
                <Link
                  href="/scan"
                  className="flex-1 rounded-full bg-zinc-950 py-3 text-center text-sm font-semibold text-white"
                >
                  Open Scanner now
                </Link>
              )}
              <button
                type="button"
                onClick={() => setShowInstallModal(false)}
                className="rounded-full border border-zinc-200 px-5 py-3 text-sm font-semibold text-zinc-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
