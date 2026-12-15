import type { WalletPassResult } from "@/types/loyalty";
import { getRuntimeEnvVar } from "@/lib/supabase/env";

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

/**
 * Issues a new Apple Wallet + Google Wallet pass via WalletWallet (or mock pass in MOCK_WALLET_MODE).
 */
export async function createWalletPass(
  payload: WalletPassPayload
): Promise<WalletPassResult> {
  const now = new Date().toISOString();

  if (isMockWalletMode()) {
    return buildMockWalletResult(payload.passId);
  }

  const { apiKey, baseUrl } = getWalletWalletConfig();

  const response = await fetch(`${baseUrl}/api/passes`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      barcodeValue: payload.passId,
      barcodeFormat: "QR",
      logoText: payload.shopName,
      organizationName: payload.shopName,
      colorPreset: "dark",
      credentials: "platform",
    }),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(
      `WalletWallet create pass failed (${response.status}): ${text}`
    );
  }

  const data = (await response.json()) as WalletWalletApiResponse;
  const serialNumber = data.serialNumber?.trim() || payload.passId;
  const googleSaveUrl = data.googleSaveUrl?.trim() || "";
  const shareUrl = data.shareUrl?.trim() || googleSaveUrl;
  const applePass = data.applePass ?? null;

  return {
    walletPassId: serialNumber,
    serialNumber,
    appleWalletUrl: shareUrl || `/api/passes/${encodeURIComponent(payload.passId)}/pkpass`,
    googleWalletUrl: googleSaveUrl,
    googleSaveUrl,
    applePass,
    shareUrl,
    isMock: false,
    provider: "walletwallet",
    updatedAt: now,
    synced: true,
  };
}

/**
 * Fetches an existing pass from WalletWallet by serialNumber (returns null in mock mode or on error).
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
    const response = await fetch(
      `${baseUrl}/api/passes/${encodeURIComponent(serialNumber)}`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        cache: "no-store",
      }
    );

    if (!response.ok) {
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
      };
    }

    const data = (await response.json()) as WalletWalletApiResponse;
    const googleSaveUrl = data.googleSaveUrl?.trim() || "";
    const shareUrl = data.shareUrl?.trim() || googleSaveUrl;

    return {
      walletPassId: serialNumber,
      serialNumber,
      appleWalletUrl: shareUrl || `/api/passes/${encodeURIComponent(passId)}/pkpass`,
      googleWalletUrl: googleSaveUrl,
      googleSaveUrl,
      applePass: data.applePass ?? null,
      shareUrl,
      isMock: false,
      provider: "walletwallet",
      updatedAt: now,
      synced: true,
    };
  } catch {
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
    };
  }
}

/**
 * Pushes updated stamp progress and a lock-screen changeMessage banner to WalletWallet.
 */
export async function updateWalletPass(
  serialNumber: string | null,
  payload: WalletPassPayload
): Promise<WalletPassResult> {
  const now = new Date().toISOString();

  if (isMockWalletMode()) {
    return buildMockWalletResult(payload.passId, serialNumber);
  }

  const { apiKey, baseUrl } = getWalletWalletConfig();

  let activeSerial = serialNumber;
  if (!activeSerial || activeSerial.startsWith("mock_pass_")) {
    const created = await createWalletPass(payload);
    activeSerial = created.serialNumber;
  }

  const stampProgress = `${payload.currentStamps} / ${payload.stampsRequired} Stamps`;
  const changeMessage =
    payload.customChangeMessage?.trim() ||
    (payload.action === "redeem"
      ? `Reward redeemed (${payload.rewardTitle})! You now have ${payload.currentStamps} of ${payload.stampsRequired} stamps at ${payload.shopName}`
      : payload.currentStamps >= payload.stampsRequired
      ? `Reward unlocked: ${payload.rewardTitle}! You have ${payload.currentStamps} of ${payload.stampsRequired} stamps at ${payload.shopName}`
      : `You now have ${payload.currentStamps} of ${payload.stampsRequired} stamps at ${payload.shopName}`);

  const response = await fetch(
    `${baseUrl}/api/passes/${encodeURIComponent(activeSerial)}`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        stampProgress,
        stampsCurrent: payload.currentStamps,
        stampsRequired: payload.stampsRequired,
        rewardTitle: payload.rewardTitle,
        changeMessage,
      }),
    }
  );

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(
      `WalletWallet update pass failed (${response.status}): ${text}`
    );
  }

  const data = (await response.json()) as WalletWalletApiResponse;
  const googleSaveUrl = data.googleSaveUrl?.trim() || "";
  const shareUrl = data.shareUrl?.trim() || googleSaveUrl;

  return {
    walletPassId: activeSerial,
    serialNumber: activeSerial,
    appleWalletUrl: shareUrl || `/api/passes/${encodeURIComponent(payload.passId)}/pkpass`,
    googleWalletUrl: googleSaveUrl,
    googleSaveUrl,
    applePass: data.applePass ?? null,
    shareUrl,
    isMock: false,
    provider: "walletwallet",
    updatedAt: now,
    synced: true,
  };
}
