import type { WalletPassResult } from "@/types/loyalty";
import { getRuntimeEnvVar } from "@/lib/supabase/env";
import {
  buildGoogleWalletHeroUrl,
  createDirectGoogleWalletPass,
  getGoogleWalletConfig,
  isGoogleWalletDirectConfigured,
  patchGoogleWalletObject,
  resolveGoogleWalletBrandColor,
  resolveGoogleWalletLogoUrl,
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

function mapHexToWalletPreset(
  hex: string
): "dark" | "blue" | "green" | "red" | "purple" | "orange" {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return "blue";
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max - min < 22) {
    return max > 180 ? "blue" : "dark";
  }
  if (g >= r && g >= b) return "green";
  if (b >= r && b >= g) return "blue";
  if (r > g && r > b) {
    if (b > g + 25) return "purple";
    if (g > 75 && b < 80) return "orange";
    return "red";
  }
  return "blue";
}

function buildWalletWalletPassBody(
  payload: WalletPassPayload,
  changeMessage?: string,
  includeRichAssets = true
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

  const brandHex = resolveGoogleWalletBrandColor(payload.brandColor);
  const colorPreset = mapHexToWalletPreset(brandHex);
  const logoUri = resolveGoogleWalletLogoUrl({
    shopName: payload.shopName,
    brandColor: brandHex,
    logoUrl: payload.logoUrl,
  });
  const heroUri = buildGoogleWalletHeroUrl({
    currentStamps: payload.currentStamps,
    stampsRequired: payload.stampsRequired,
    brandColor: brandHex,
    rewardTitle: payload.rewardTitle,
  });

  return {
    barcodeValue: payload.passId,
    barcodeFormat: "QR",
    title: payload.shopName,
    logoText: payload.shopName,
    organizationName: payload.shopName,
    colorPreset,
    ...(includeRichAssets
      ? {
          color: brandHex,
          hexBackgroundColor: brandHex,
          logoURL: logoUri,
          stripURL: heroUri,
          programLogo: {
            sourceUri: { uri: logoUri },
            contentDescription: {
              defaultValue: {
                language: "en-US",
                value: `${payload.shopName} logo`,
              },
            },
          },
          logo: {
            sourceUri: { uri: logoUri },
            contentDescription: {
              defaultValue: {
                language: "en-US",
                value: `${payload.shopName} logo`,
              },
            },
          },
          heroImage: {
            sourceUri: { uri: heroUri },
            contentDescription: {
              defaultValue: {
                language: "en-US",
                value: `${payload.currentStamps} of ${payload.stampsRequired} stamps`,
              },
            },
          },
        }
      : {}),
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
 * Issues a new Apple Wallet + Google Wallet pass via WalletWallet (or Direct Google Wallet / mock pass).
 */
export async function createWalletPass(
  payload: WalletPassPayload
): Promise<WalletPassResult> {
  const now = new Date().toISOString();
  const mockMode = isMockWalletMode();
  const directGoogleCreds = getGoogleWalletConfig();

  if (mockMode && !directGoogleCreds) {
    console.warn(
      `[WalletAPI] MOCK_WALLET_MODE=true -> skipping live createWalletPass for passId=${payload.passId}`
    );
    return buildMockWalletResult(payload.passId);
  }

  if (mockMode && directGoogleCreds) {
    const directRes = await createDirectGoogleWalletPass({
      passId: payload.passId,
      programId: payload.programId,
      shopName: payload.shopName,
      brandColor: payload.brandColor,
      logoUrl: payload.logoUrl,
      customerName: payload.customerName,
      currentStamps: payload.currentStamps,
      stampsRequired: payload.stampsRequired,
      rewardTitle: payload.rewardTitle,
      googleReviewUrl: payload.googleReviewUrl,
      geofenceLocations: payload.geofenceLocations,
    });
    if (!directRes.ok) {
      throw new Error(directRes.error || "Google Wallet create failed.");
    }
    return {
      walletPassId: directRes.resourceId,
      serialNumber: directRes.resourceId,
      appleWalletUrl: `/api/passes/${encodeURIComponent(payload.passId)}/pkpass`,
      googleWalletUrl: directRes.googleSaveUrl,
      googleSaveUrl: directRes.googleSaveUrl,
      applePass: null,
      shareUrl: directRes.googleSaveUrl,
      isMock: false,
      provider: "google_wallet",
      updatedAt: now,
      synced: true,
      syncStatus: directRes.status,
    };
  }

  const { apiKey, baseUrl } = getWalletWalletConfig();
  const endpoint = `${baseUrl}/api/passes`;

  let response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(buildWalletWalletPassBody(payload, undefined, true)),
  });

  let rawBody = await response.text().catch(() => "");
  if (response.status === 400) {
    console.warn(
      `[WalletWallet] POST ${endpoint} returned 400 with rich branding fields, retrying with base preset payload: ${rawBody}`
    );
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(buildWalletWalletPassBody(payload, undefined, false)),
    });
    rawBody = await response.text().catch(() => "");
  }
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
    let response = await fetch(endpoint, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        ...buildWalletWalletPassBody(payload, changeMessage, true),
        notifyPreference: "notifyOnUpdate",
        messageType: "TEXT_AND_NOTIFY",
        message_type: "TEXT_AND_NOTIFY",
      }),
    });

    let rawBody = await response.text().catch(() => "");
    if (response.status === 400) {
      console.warn(
        `[WalletWallet] PUT ${endpoint} returned 400 with rich branding fields, retrying with base preset payload: ${rawBody}`
      );
      response = await fetch(endpoint, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          ...buildWalletWalletPassBody(payload, changeMessage, false),
          notifyPreference: "notifyOnUpdate",
          messageType: "TEXT_AND_NOTIFY",
          message_type: "TEXT_AND_NOTIFY",
        }),
      });
      rawBody = await response.text().catch(() => "");
    }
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

    // Patch pass fields with notifyPreference: "notifyOnUpdate" and updated heroImage when stamps/reward state changed
    if (payload.action !== "broadcast") {
      await patchGoogleWalletObject({
        resourceId,
        currentStamps: payload.currentStamps,
        stampsRequired: payload.stampsRequired,
        rewardTitle: payload.rewardTitle,
        programId: payload.programId,
        shopName: payload.shopName,
        brandColor: payload.brandColor,
        logoUrl: payload.logoUrl,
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
