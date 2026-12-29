import { getRuntimeEnvVar } from "@/lib/supabase/env";

export type GoogleWalletObjectType = "loyaltyObject" | "genericObject";

export interface GoogleWalletApiResult {
  ok: boolean;
  status: number;
  body: string;
  endpoint: string;
  error?: string;
}

interface GoogleServiceAccountCreds {
  issuerId: string;
  clientEmail: string;
  privateKey: string;
  objectType: GoogleWalletObjectType;
}

let cachedAccessToken: { token: string; expiresAtMs: number } | null = null;

function base64UrlEncodeBytes(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64UrlEncodeJson(obj: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  return base64UrlEncodeBytes(bytes);
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const normalized = pem.replace(/\\n/g, "\n");
  const base64 = normalized
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function getGoogleWalletConfig(): GoogleServiceAccountCreds | null {
  const issuerId = getRuntimeEnvVar(
    "GOOGLE_WALLET_ISSUER_ID",
    process.env.GOOGLE_WALLET_ISSUER_ID
  );
  const rawType = getRuntimeEnvVar(
    "GOOGLE_WALLET_OBJECT_TYPE",
    process.env.GOOGLE_WALLET_OBJECT_TYPE
  );
  const objectType: GoogleWalletObjectType =
    rawType === "genericObject" ? "genericObject" : "loyaltyObject";

  let clientEmail = getRuntimeEnvVar(
    "GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL",
    process.env.GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL
  );
  let privateKey = getRuntimeEnvVar(
    "GOOGLE_WALLET_PRIVATE_KEY",
    process.env.GOOGLE_WALLET_PRIVATE_KEY
  );

  const rawJson = getRuntimeEnvVar(
    "GOOGLE_WALLET_SERVICE_ACCOUNT_JSON",
    process.env.GOOGLE_WALLET_SERVICE_ACCOUNT_JSON
  );
  if ((!clientEmail || !privateKey) && rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as {
        client_email?: string;
        private_key?: string;
      };
      clientEmail = clientEmail || parsed.client_email?.trim() || "";
      privateKey = privateKey || parsed.private_key?.trim() || "";
    } catch (err) {
      console.error("[GoogleWallet] Failed to parse GOOGLE_WALLET_SERVICE_ACCOUNT_JSON:", err);
    }
  }

  if (!issuerId || !clientEmail || !privateKey) {
    return null;
  }

  return {
    issuerId,
    clientEmail,
    privateKey,
    objectType,
  };
}

export function isGoogleWalletDirectConfigured(): boolean {
  return Boolean(getGoogleWalletConfig());
}

export function resolveGoogleWalletResourceId(
  issuerId: string,
  serialOrPassId: string | null | undefined,
  fallbackPassId: string
): string {
  const candidate = (serialOrPassId || fallbackPassId).trim();
  if (candidate.startsWith(`${issuerId}.`)) {
    return candidate;
  }
  const safeSuffix = fallbackPassId.replace(/[^a-zA-Z0-9._-]/g, "_");
  return `${issuerId}.${safeSuffix}`;
}

async function getGoogleAccessToken(
  creds: GoogleServiceAccountCreds
): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1000);
  if (cachedAccessToken && cachedAccessToken.expiresAtMs > Date.now() + 60_000) {
    return cachedAccessToken.token;
  }

  const header = base64UrlEncodeJson({ alg: "RS256", typ: "JWT" });
  const claim = base64UrlEncodeJson({
    iss: creds.clientEmail,
    scope: "https://www.googleapis.com/auth/wallet_object.issuer",
    aud: "https://oauth2.googleapis.com/token",
    iat: nowSec,
    exp: nowSec + 3600,
  });

  const unsignedJwt = `${header}.${claim}`;
  const keyData = pemToArrayBuffer(creds.privateKey);
  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    keyData,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signatureBuffer = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    new TextEncoder().encode(unsignedJwt)
  );
  const assertion = `${unsignedJwt}.${base64UrlEncodeBytes(
    new Uint8Array(signatureBuffer)
  )}`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }).toString(),
  });

  const tokenBodyText = await tokenRes.text().catch(() => "");
  if (!tokenRes.ok) {
    console.error(
      `[GoogleWallet] OAuth2 token error HTTP ${tokenRes.status}:`,
      tokenBodyText
    );
    throw new Error(
      `Google OAuth2 failed (${tokenRes.status}): ${tokenBodyText}`
    );
  }

  const parsed = JSON.parse(tokenBodyText) as {
    access_token?: string;
    expires_in?: number;
  };
  if (!parsed.access_token) {
    throw new Error("Google OAuth2 response missing access_token.");
  }

  cachedAccessToken = {
    token: parsed.access_token,
    expiresAtMs: Date.now() + (parsed.expires_in ?? 3500) * 1000,
  };
  return parsed.access_token;
}

/**
 * Calls Google Wallet's addMessage endpoint with message_type: "TEXT_AND_NOTIFY"
 * so Android devices display a lock-screen push notification.
 */
export async function sendGoogleWalletAddMessage(params: {
  resourceId: string;
  header: string;
  body: string;
  messageId?: string;
  objectType?: GoogleWalletObjectType;
}): Promise<GoogleWalletApiResult> {
  const creds = getGoogleWalletConfig();
  if (!creds) {
    return {
      ok: false,
      status: 0,
      body: "",
      endpoint: "",
      error:
        "Google Wallet direct credentials (GOOGLE_WALLET_ISSUER_ID / service account) are not configured.",
    };
  }

  const objectType = params.objectType ?? creds.objectType;
  const endpoint = `https://walletobjects.googleapis.com/walletobjects/v1/${objectType}/${encodeURIComponent(
    params.resourceId
  )}/addMessage`;

  try {
    const accessToken = await getGoogleAccessToken(creds);
    const payload = {
      message: {
        header: params.header.slice(0, 60),
        body: params.body,
        id:
          params.messageId ||
          `nv_msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        message_type: "TEXT_AND_NOTIFY",
      },
    };

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
    });

    const responseBody = await res.text().catch(() => "");

    if (!res.ok) {
      console.error(
        `[GoogleWallet] POST ${endpoint} -> HTTP ${res.status} | body=${responseBody}`
      );
      return {
        ok: false,
        status: res.status,
        body: responseBody,
        endpoint,
        error: `Google Wallet addMessage failed (HTTP ${res.status}): ${responseBody}`,
      };
    }

    console.info(
      `[GoogleWallet] POST ${endpoint} -> HTTP ${res.status} (TEXT_AND_NOTIFY) | body=${responseBody}`
    );

    return {
      ok: true,
      status: res.status,
      body: responseBody,
      endpoint,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Google Wallet request failed.";
    console.error(`[GoogleWallet] POST ${endpoint} error:`, msg);
    return {
      ok: false,
      status: 0,
      body: "",
      endpoint,
      error: msg,
    };
  }
}

/**
 * Patches pass fields on Google Wallet loyaltyObject/genericObject with
 * notifyPreference: "notifyOnUpdate" so stamp/field updates notify the user.
 */
export async function patchGoogleWalletObject(params: {
  resourceId: string;
  currentStamps: number;
  stampsRequired: number;
  rewardTitle: string;
  googleReviewUrl?: string | null;
  geofenceLocations?: {
    latitude: number;
    longitude: number;
    relevantText?: string;
  }[];
  objectType?: GoogleWalletObjectType;
}): Promise<GoogleWalletApiResult> {
  const creds = getGoogleWalletConfig();
  if (!creds) {
    return {
      ok: false,
      status: 0,
      body: "",
      endpoint: "",
      error:
        "Google Wallet direct credentials (GOOGLE_WALLET_ISSUER_ID / service account) are not configured.",
    };
  }

  const objectType = params.objectType ?? creds.objectType;
  const endpoint = `https://walletobjects.googleapis.com/walletobjects/v1/${objectType}/${encodeURIComponent(
    params.resourceId
  )}`;

  try {
    const accessToken = await getGoogleAccessToken(creds);
    const stampLabel = `${params.currentStamps} / ${params.stampsRequired}`;
    const cleanReviewUrl = params.googleReviewUrl?.trim() || "";
    const linksModuleData = cleanReviewUrl
      ? {
          linksModuleData: {
            uris: [
              {
                uri: cleanReviewUrl,
                description: "Review us on Google",
                id: "google_review_link",
              },
            ],
          },
        }
      : {};

    const merchantLocations = (params.geofenceLocations ?? [])
      .filter(
        (loc) => Number.isFinite(loc.latitude) && Number.isFinite(loc.longitude)
      )
      .slice(0, 10)
      .map((loc) => ({
        latitude: loc.latitude,
        longitude: loc.longitude,
      }));

    const patchBody =
      objectType === "genericObject"
        ? {
            notifyPreference: "notifyOnUpdate",
            textModulesData: [
              {
                id: "stamps_progress",
                header: "Stamps",
                body: `${stampLabel} (${params.rewardTitle})`,
              },
            ],
            ...(merchantLocations.length > 0 ? { merchantLocations } : {}),
            ...linksModuleData,
          }
        : {
            notifyPreference: "notifyOnUpdate",
            loyaltyPoints: {
              label: "Stamps",
              balance: {
                string: stampLabel,
              },
            },
            textModulesData: [
              {
                id: "reward",
                header: "Reward",
                body: params.rewardTitle,
              },
            ],
            ...(merchantLocations.length > 0 ? { merchantLocations } : {}),
            ...linksModuleData,
          };

    const res = await fetch(endpoint, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(patchBody),
    });

    const responseBody = await res.text().catch(() => "");

    if (!res.ok) {
      console.error(
        `[GoogleWallet] PATCH ${endpoint} -> HTTP ${res.status} | body=${responseBody}`
      );
      return {
        ok: false,
        status: res.status,
        body: responseBody,
        endpoint,
        error: `Google Wallet PATCH failed (HTTP ${res.status}): ${responseBody}`,
      };
    }

    console.info(
      `[GoogleWallet] PATCH ${endpoint} -> HTTP ${res.status} (notifyOnUpdate) | body=${responseBody}`
    );

    return {
      ok: true,
      status: res.status,
      body: responseBody,
      endpoint,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Google Wallet PATCH failed.";
    console.error(`[GoogleWallet] PATCH ${endpoint} error:`, msg);
    return {
      ok: false,
      status: 0,
      body: "",
      endpoint,
      error: msg,
    };
  }
}
