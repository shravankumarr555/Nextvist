"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Bell, BellRing, Check, Loader2, Share } from "lucide-react";

interface WebPushOptInButtonProps {
  customerId: string;
  cardId: string;
  shopName: string;
  locationId?: string | null;
  vapidPublicKey?: string;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function WebPushOptInButton({
  customerId,
  cardId,
  shopName,
  locationId = null,
  vapidPublicKey = "",
}: WebPushOptInButtonProps) {
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const clientEnv = useSyncExternalStore(
    () => () => {},
    () => {
      const ua = navigator.userAgent || "";
      const isIOS =
        /iPad|iPhone|iPod/.test(ua) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      const isStandalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        Boolean(
          (navigator as Navigator & { standalone?: boolean }).standalone
        );
      const supported =
        "serviceWorker" in navigator &&
        "PushManager" in window &&
        "Notification" in window;
      return `${isIOS ? "1" : "0"}|${isStandalone ? "1" : "0"}|${
        supported ? "1" : "0"
      }`;
    },
    () => "0|0|0"
  );

  const [iosFlag, standaloneFlag, supportedFlag] = clientEnv.split("|");
  const isIOS = iosFlag === "1";
  const isStandalone = standaloneFlag === "1";
  const pushSupported = supportedFlag === "1";

  const resolvedPublicKey = (
    vapidPublicKey ||
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ||
    ""
  ).trim();

  useEffect(() => {
    if (!pushSupported) return;
    let cancelled = false;
    navigator.serviceWorker
      .getRegistration("/sw.js")
      .then((reg) => (reg ? reg.pushManager.getSubscription() : null))
      .then((sub) => {
        if (!cancelled && sub && Notification.permission === "granted") {
          setIsSubscribed(true);
          setStatusMessage("Alerts enabled!");
        } else if (!cancelled && Notification.permission === "denied") {
          setErrorMsg("Permission blocked in browser settings");
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [pushSupported]);

  async function handleEnableAlerts() {
    setErrorMsg(null);
    setStatusMessage(null);

    if (isIOS && !isStandalone) {
      setErrorMsg(
        "On iPhone: tap Share → Add to Home Screen first, then open NextVisit from your Home Screen to enable alerts."
      );
      return;
    }

    if (!pushSupported) {
      setErrorMsg("This browser does not support lock-screen web alerts.");
      return;
    }

    if (Notification.permission === "denied") {
      setErrorMsg("Permission blocked in browser settings");
      return;
    }

    if (!resolvedPublicKey) {
      setErrorMsg(
        "Push alerts are not configured yet (missing VAPID public key)."
      );
      return;
    }

    setIsSubscribing(true);
    try {
      // 1. Register /sw.js if not already registered
      let registration = await navigator.serviceWorker.getRegistration("/sw.js");
      if (!registration) {
        registration = await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
          updateViaCache: "none",
        });
      }

      // 2. Request notification permission directly inside click handler
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        throw new Error(
          permission === "denied"
            ? "Permission blocked in browser settings"
            : "Notification permission was dismissed."
        );
      }

      const readyReg = registration.active
        ? registration
        : await navigator.serviceWorker.ready;

      // 3. Subscribe via pushManager using VAPID public key
      let subscription = await readyReg.pushManager.getSubscription();
      if (!subscription) {
        const keyBytes = urlBase64ToUint8Array(resolvedPublicKey);
        const keyBuffer = new Uint8Array(keyBytes.length);
        keyBuffer.set(keyBytes);
        subscription = await readyReg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: keyBuffer.buffer,
        });
      }

      // 4. Save subscription (endpoint, p256dh, auth, pass_id, location_id) to Supabase
      const subJson = subscription.toJSON();
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId,
          passId: customerId,
          cardId,
          ...(locationId ? { locationId } : {}),
          subscription: {
            endpoint: subJson.endpoint,
            keys: {
              p256dh: subJson.keys?.p256dh,
              auth: subJson.keys?.auth,
            },
          },
        }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Could not save notification settings.");
      }

      setIsSubscribed(true);
      setStatusMessage("Alerts enabled!");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not enable offer alerts."
      );
    } finally {
      setIsSubscribing(false);
    }
  }

  return (
    <div className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-5 shadow-xs">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
              isSubscribed
                ? "bg-[#059669] text-white"
                : "bg-[#F0FDFA] text-[#0F766E]"
            }`}
          >
            {isSubscribed ? (
              <BellRing className="h-5 w-5" />
            ) : (
              <Bell className="h-5 w-5" />
            )}
          </span>
          <div>
            <p className="text-sm font-bold text-[#111827]">
              {isSubscribed
                ? `Lock-screen alerts active for ${shopName}`
                : "Enable Lock Screen Alerts"}
            </p>
            <p className="mt-0.5 text-xs text-[#4B5563]">
              {isSubscribed
                ? "You will get instant stamp updates and exclusive offers directly on your lock screen."
                : "Instant stamp receipts and special offers — no app download required."}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={isSubscribing || isSubscribed}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            void handleEnableAlerts();
          }}
          className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full px-5 py-3 text-xs font-extrabold transition-all ${
            isSubscribed
              ? "border border-[#059669]/25 bg-emerald-50 text-[#059669]"
              : "btn-3d-gold disabled:opacity-60"
          }`}
        >
          {isSubscribing ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Enabling...
            </>
          ) : isSubscribed ? (
            <>
              <Check className="h-3.5 w-3.5" />
              Alerts Enabled
            </>
          ) : (
            <>
              <Bell className="h-3.5 w-3.5" />
              Enable Lock Screen Alerts
            </>
          )}
        </button>
      </div>

      {isIOS && !isStandalone && (
        <p className="mt-3 flex items-center gap-1.5 rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] px-3.5 py-2 text-[11px] font-semibold text-[#4B5563]">
          <Share className="h-3.5 w-3.5 shrink-0 text-[#0F766E]" />
          On iPhone: tap Share → Add to Home Screen, then enable alerts.
        </p>
      )}

      {statusMessage && !errorMsg && (
        <p className="mt-2.5 flex items-center gap-1.5 rounded-2xl border border-[#059669]/20 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-[#059669]">
          <Check className="h-3.5 w-3.5 shrink-0" />
          {statusMessage}
        </p>
      )}

      {errorMsg && (
        <p className="mt-2.5 rounded-2xl border border-[#DC2626]/20 bg-red-50 px-3.5 py-2 text-xs font-medium text-[#DC2626]">
          {errorMsg}
        </p>
      )}
    </div>
  );
}
