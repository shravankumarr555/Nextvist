import type { WalletPassResult } from "@/types/loyalty";
import { getRuntimeEnvVar } from "@/lib/supabase/env";
import {
  getGoogleWalletConfig,
  isGoogleWalletDirectConfigured,
  patchGoogleWalletObject,
  resolveGoogleWalletResourceId,
  sendGoogleWalletAddMessage,
  type GoogleWalletApiResult,
} from "@/lib/google-wallet";

export interface WalletGeofenceLocation {
  latitude: number;
  longitude: number;
  relevantText?: string;
}

export interface WalletPassPayload {
  passId: string;
  programId: string;
  shopName: string;
  brandColor: string;
  logoUrl: string | null;
  customerName: string;
  customerPhone: string;
  currentStamps: number;
  stampsRequired: number;
  rewardTitle: string;
  googleReviewUrl?: string | null;
  geofenceLocations?: WalletGeofenceLocation[];
  action?: "create" | "stamp" | "redeem" | "broadcast";
  customChangeMessage?: string;
}

interface WalletWalletApiResponse {
  serialNumber?: string;
  googleSaveUrl?: string;
  applePass?: string | null;
  shareUrl?: string;
}

const WALLETWALLET_BASE_URL = "https://api.walletwallet.dev";

export function isMockWalletMode(): boolean {
  const flag = getRuntimeEnvVar(
    "MOCK_WALLET_MODE",
    process.env.MOCK_WALLET_MODE
  ).toLowerCase();
  const apiKey = getRuntimeEnvVar(
    "WALLET_API_KEY",
    process.env.WALLET_API_KEY
  );

  if (flag === "false" && apiKey) {
    return false;
  }
  return true;
}

function getWalletWalletConfig() {
  const apiKey = getRuntimeEnvVar(
    "WALLET_API_KEY",
    process.env.WALLET_API_KEY
  );
  if (!apiKey) {
    throw new Error(
      "WALLET_API_KEY is missing. Add it to .env.local or set MOCK_WALLET_MODE=true."
    );
  }
  const baseUrl =
    getRuntimeEnvVar(
      "WALLET_API_BASE_URL",
      process.env.WALLET_API_BASE_URL
    ).replace(/\/+$/, "") || WALLETWALLET_BASE_URL;

  return { apiKey, baseUrl };
}

function buildMockWalletResult(
  passId: string,
  serialOverride?: string | null
): WalletPassResult {
  const now = new Date().toISOString();
  const serialNumber =
    serialOverride || `mock_pass_${passId.replace(/-/g, "").slice(0, 12)}`;
  return {
    walletPassId: serialNumber,
    serialNumber,
    appleWalletUrl: `#mock-apple-wallet-${serialNumber}`,
    googleWalletUrl: `#mock-google-wallet-${serialNumber}`,
    googleSaveUrl: `#mock-google-wallet-${serialNumber}`,
    applePass: null,
    shareUrl: `#mock-share-${serialNumber}`,
    isMock: true,
    provider: "mock",
    updatedAt: now,
    synced: true,
  };
}

function buildWalletWalletPassBody(
  payload: WalletPassPayload,
  changeMessage?: string
) {
  const stampValue = `${payload.currentStamps} / ${payload.stampsRequired} Stamps`;
  const isBroadcast = payload.action === "broadcast";
  const broadcastText = payload.customChangeMessage?.trim();

  const primaryFields = [
    {
      label: "STAMPS",
      value: stampValue,
      ...(changeMessage ? { changeMessage } : {}),
    },
  ];

  const secondaryFields = [
    {
      label: "REWARD",
      value: payload.rewardTitle || "Free reward",
    },
    {
      label: "MEMBER",
      value: payload.customerName || "Member",
    },
    ...(isBroadcast && broadcastText
      ? [
          {
            label: "MESSAGE",
            value: broadcastText,
            changeMessage: broadcastText,
          },
        ]
      : []),
  ];

  const reviewUrl = payload.googleReviewUrl?.trim() || "";
  const backFields = reviewUrl
    ? [
        {
          label: "Review us on Google",
          value: reviewUrl,
        },
      ]
    : [];

  const linksModuleData = reviewUrl
    ? {
        uris: [
          {
            uri: reviewUrl,
            description: "Review us on Google",
            id: "google_review_link",
          },
        ],
      }
    : undefined;

  const geofenceEntries = (payload.geofenceLocations ?? [])
    .filter(
      (loc) => Number.isFinite(loc.latitude) && Number.isFinite(loc.longitude)
    )
    .slice(0, 10);

  const appleLocations = geofenceEntries.map((loc) => ({
    latitude: loc.latitude,
    longitude: loc.longitude,
    relevantText:
      loc.relevantText?.trim() ||
      `You're near ${payload.shopName}! Tap to collect a stamp.`,
  }));

  const googleMerchantLocations = geofenceEntries.map((loc) => ({
    latitude: loc.latitude,
    longitude: loc.longitude,
  }));

  return {
    barcodeValue: payload.passId,
    barcodeFormat: "QR",
    title: payload.shopName,
    logoText: payload.shopName,
    organizationName: payload.shopName,
    colorPreset: "dark",
    credentials: "platform",
    primaryFields,
    secondaryFields,
    ...(appleLocations.length > 0 ? { locations: appleLocations } : {}),
    ...(googleMerchantLocations.length > 0
      ? { merchantLocations: googleMerchantLocations }
      : {}),
    ...(backFields.length > 0 ? { backFields } : {}),
    ...(linksModuleData ? { linksModuleData } : {}),
    ...(changeMessage ? { changeMessage } : {}),
  };
}

/**
 * Issues a new Apple Wallet + Google Wallet pass via WalletWallet (or mock pass in MOCK_WALLET_MODE).
 */
export async function createWalletPass(
  payload: WalletPassPayload
): Promise<WalletPassResult> {
  const now = new Date().toISOString();

  if (isMockWalletMode()) {
    console.warn(
      `[WalletAPI] MOCK_WALLET_MODE=true -> skipping live createWalletPass for passId=${payload.passId}`
    );
    return buildMockWalletResult(payload.passId);
  }

  const { apiKey, baseUrl } = getWalletWalletConfig();
  const endpoint = `${baseUrl}/api/passes`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(buildWalletWalletPassBody(payload)),
  });

  const rawBody = await response.text().catch(() => "");
  if (!response.ok) {
    console.error(
      `[WalletWallet] POST ${endpoint} -> HTTP ${response.status} | body=${rawBody}`
    );
    throw new Error(
      `WalletWallet create pass failed (${response.status}): ${rawBody}`
    );
  }

  console.info(
    `[WalletWallet] POST ${endpoint} -> HTTP ${response.status} | passId=${payload.passId}`
  );

  const data = (rawBody ? JSON.parse(rawBody) : {}) as WalletWalletApiResponse;
  const serialNumber = data.serialNumber?.trim() || payload.passId;
  const googleSaveUrl = data.googleSaveUrl?.trim() || "";
  const shareUrl = data.shareUrl?.trim() || googleSaveUrl;
  const applePass = data.applePass ?? null;

  return {
    walletPassId: serialNumber,
    serialNumber,
    appleWalletUrl:
      shareUrl || `/api/passes/${encodeURIComponent(payload.passId)}/pkpass`,
    googleWalletUrl: googleSaveUrl,
    googleSaveUrl,
    applePass,
    shareUrl,
    isMock: false,
    provider: "walletwallet",
    updatedAt: now,
    synced: true,
    syncStatus: response.status,
  };
}

/**
 * Fetches an existing pass from WalletWallet by serialNumber (returns mock result in MOCK_WALLET_MODE).
 */
export async function getWalletPass(
  serialNumber: string | null,
  passId: string
): Promise<WalletPassResult> {
  if (
    isMockWalletMode() ||
    !serialNumber ||
    serialNumber.startsWith("mock_pass_")
  ) {
    return buildMockWalletResult(passId, serialNumber);
  }

  const now = new Date().toISOString();
  try {
    const { apiKey, baseUrl } = getWalletWalletConfig();
    const endpoint = `${baseUrl}/api/passes/${encodeURIComponent(serialNumber)}`;
    const response = await fetch(endpoint, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      cache: "no-store",
    });

    const rawBody = await response.text().catch(() => "");
    if (!response.ok) {
      console.error(
        `[WalletWallet] GET ${endpoint} -> HTTP ${response.status} | body=${rawBody}`
      );
      return {
        walletPassId: serialNumber,
        serialNumber,
        appleWalletUrl: `/api/passes/${encodeURIComponent(passId)}/pkpass`,
        googleWalletUrl: "",
        googleSaveUrl: "",
        applePass: null,
        shareUrl: "",
        isMock: false,
        provider: "walletwallet",
        updatedAt: now,
        synced: false,
        syncStatus: response.status,
        syncError: `HTTP ${response.status}: ${rawBody}`,
      };
    }

    const data = (rawBody ? JSON.parse(rawBody) : {}) as WalletWalletApiResponse;
    const googleSaveUrl = data.googleSaveUrl?.trim() || "";
    const shareUrl = data.shareUrl?.trim() || googleSaveUrl;

    return {
      walletPassId: serialNumber,
      serialNumber,
      appleWalletUrl:
        shareUrl || `/api/passes/${encodeURIComponent(passId)}/pkpass`,
      googleWalletUrl: googleSaveUrl,
      googleSaveUrl,
      applePass: data.applePass ?? null,
      shareUrl,
      isMock: false,
      provider: "walletwallet",
      updatedAt: now,
      synced: true,
      syncStatus: response.status,
    };
  } catch (err) {
    return {
      walletPassId: serialNumber,
      serialNumber,
      appleWalletUrl: `/api/passes/${encodeURIComponent(passId)}/pkpass`,
      googleWalletUrl: "",
      googleSaveUrl: "",
      applePass: null,
      shareUrl: "",
      isMock: false,
      provider: "walletwallet",
      updatedAt: now,
      synced: false,
      syncError: err instanceof Error ? err.message : "Wallet fetch failed.",
    };
  }
}

/**
 * Pushes updated stamp progress and a lock-screen notification banner to:
 * 1) WalletWallet REST API (when MOCK_WALLET_MODE=false) with notifyPreference: "notifyOnUpdate" & TEXT_AND_NOTIFY
 * 2) Google Wallet REST API directly (when GOOGLE_WALLET_ISSUER_ID & service account are configured)
 *    via PATCH (notifyPreference: "notifyOnUpdate") + POST .../addMessage (message_type: "TEXT_AND_NOTIFY").
 */
export async function updateWalletPass(
  serialNumber: string | null,
  payload: WalletPassPayload
): Promise<WalletPassResult> {
  const now = new Date().toISOString();
  const mockMode = isMockWalletMode();
  const directGoogleCreds = getGoogleWalletConfig();

  if (mockMode && !directGoogleCreds) {
    console.warn(
      `[WalletAPI] MOCK_WALLET_MODE=true -> Android/iOS lock-screen push NOT sent for passId=${payload.passId} (action=${payload.action ?? "stamp"}). Set MOCK_WALLET_MODE=false to send live notifications.`
    );
    return buildMockWalletResult(payload.passId, serialNumber);
  }

  const changeMessage =
    payload.customChangeMessage?.trim() ||
    (payload.action === "redeem"
      ? `Reward redeemed (${payload.rewardTitle})! You now have ${payload.currentStamps} of ${payload.stampsRequired} stamps at ${payload.shopName}`
      : payload.currentStamps >= payload.stampsRequired
      ? `Reward unlocked: ${payload.rewardTitle}! You have ${payload.currentStamps} of ${payload.stampsRequired} stamps at ${payload.shopName}`
      : `You now have ${payload.currentStamps} of ${payload.stampsRequired} stamps at ${payload.shopName}`);

  let activeSerial = serialNumber;
  let walletWalletResult: WalletPassResult | null = null;

  if (!mockMode) {
    const { apiKey, baseUrl } = getWalletWalletConfig();

    if (!activeSerial || activeSerial.startsWith("mock_pass_")) {
      const created = await createWalletPass(payload);
      activeSerial = created.serialNumber;
    }

    const endpoint = `${baseUrl}/api/passes/${encodeURIComponent(activeSerial)}`;
    const response = await fetch(endpoint, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        ...buildWalletWalletPassBody(payload, changeMessage),
        notifyPreference: "notifyOnUpdate",
        messageType: "TEXT_AND_NOTIFY",
        message_type: "TEXT_AND_NOTIFY",
      }),
    });

    const rawBody = await response.text().catch(() => "");
    if (!response.ok) {
      console.error(
        `[WalletWallet] PUT ${endpoint} -> HTTP ${response.status} | body=${rawBody}`
      );
      throw new Error(
        `WalletWallet update pass failed (HTTP ${response.status}): ${rawBody}`
      );
    }

    console.info(
      `[WalletWallet] PUT ${endpoint} -> HTTP ${response.status} | body=${rawBody}`
    );

    const data = (rawBody ? JSON.parse(rawBody) : {}) as WalletWalletApiResponse;
    const googleSaveUrl = data.googleSaveUrl?.trim() || "";
    const shareUrl = data.shareUrl?.trim() || googleSaveUrl;

    walletWalletResult = {
      walletPassId: activeSerial,
      serialNumber: activeSerial,
      appleWalletUrl:
        shareUrl || `/api/passes/${encodeURIComponent(payload.passId)}/pkpass`,
      googleWalletUrl: googleSaveUrl,
      googleSaveUrl,
      applePass: data.applePass ?? null,
      shareUrl,
      isMock: false,
      provider: "walletwallet",
      updatedAt: now,
      synced: true,
      syncStatus: response.status,
    };
  }

  let googleDirectResult: GoogleWalletApiResult | null = null;
  if (directGoogleCreds) {
    const resourceId = resolveGoogleWalletResourceId(
      directGoogleCreds.issuerId,
      activeSerial,
      payload.passId
    );

    // Patch pass fields with notifyPreference: "notifyOnUpdate" when stamps/reward state changed
    if (payload.action !== "broadcast") {
      await patchGoogleWalletObject({
        resourceId,
        currentStamps: payload.currentStamps,
        stampsRequired: payload.stampsRequired,
        rewardTitle: payload.rewardTitle,
        googleReviewUrl: payload.googleReviewUrl,
        geofenceLocations: payload.geofenceLocations,
      });
    }

    // Explicitly invoke .../addMessage with message_type: "TEXT_AND_NOTIFY" for Android lock-screen notification
    googleDirectResult = await sendGoogleWalletAddMessage({
      resourceId,
      header: payload.shopName,
      body: changeMessage,
    });
  }

  if (walletWalletResult) {
    return {
      ...walletWalletResult,
      ...(googleDirectResult
        ? {
            googleWalletResponse: {
              ok: googleDirectResult.ok,
              status: googleDirectResult.status,
              body: googleDirectResult.body,
              endpoint: googleDirectResult.endpoint,
            },
          }
        : {}),
    };
  }

  // Direct Google Wallet only mode
  const fallbackSerial =
    activeSerial ||
    `${directGoogleCreds?.issuerId}.${payload.passId.replace(/-/g, "_")}`;

  return {
    walletPassId: fallbackSerial,
    serialNumber: fallbackSerial,
    appleWalletUrl: "",
    googleWalletUrl: "",
    googleSaveUrl: "",
    applePass: null,
    shareUrl: "",
    isMock: false,
    provider: "google_wallet",
    updatedAt: now,
    synced: googleDirectResult?.ok ?? false,
    syncStatus: googleDirectResult?.status ?? 0,
    syncError: googleDirectResult?.ok ? null : googleDirectResult?.error ?? null,
    googleWalletResponse: googleDirectResult
      ? {
          ok: googleDirectResult.ok,
          status: googleDirectResult.status,
          body: googleDirectResult.body,
          endpoint: googleDirectResult.endpoint,
        }
      : null,
  };
}

export { isGoogleWalletDirectConfigured };
