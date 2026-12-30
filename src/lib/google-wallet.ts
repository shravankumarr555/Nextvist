import { getMemberCode, isLightColor, normalizeHex } from "@/lib/colors";
import { getShopMonogram } from "@/lib/png-icon";
import { getSiteUrl, PRODUCTION_SITE_URL } from "@/lib/site";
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

export function resolveGoogleWalletClassId(
  issuerId: string,
  programId: string
): string {
  const safeProgram = (programId || "default").replace(/[^a-zA-Z0-9._-]/g, "_");
  return `${issuerId}.nv_${safeProgram}`;
}

export function getGoogleWalletHttpsBase(): string {
  const siteUrl = getSiteUrl();
  return siteUrl.startsWith("https://") ? siteUrl : PRODUCTION_SITE_URL;
}

export function resolveGoogleWalletBrandColor(
  brandColor?: string | null
): string {
  const trimmed = brandColor?.trim() ?? "";
  if (!trimmed) {
    return "#14213D";
  }
  return normalizeHex(trimmed, "#14213D");
}

export function resolveGoogleWalletAccentColor(brandHex: string): string {
  return isLightColor(brandHex) ? "#0F766E" : "#A3E635";
}

export function resolveGoogleWalletLogoUrl(opts: {
  shopName: string;
  brandColor?: string | null;
  logoUrl?: string | null;
}): string {
  const httpsBase = getGoogleWalletHttpsBase();
  const trimmedLogo = opts.logoUrl?.trim() ?? "";
  if (trimmedLogo && /^https:\/\//i.test(trimmedLogo)) {
    return trimmedLogo;
  }
  if (trimmedLogo && /^http:\/\//i.test(trimmedLogo)) {
    return trimmedLogo.replace(/^http:\/\//i, "https://");
  }
  if (trimmedLogo && trimmedLogo.startsWith("/")) {
    return `${httpsBase}${trimmedLogo}`;
  }
  const brandHex = resolveGoogleWalletBrandColor(opts.brandColor);
  const monogram = getShopMonogram(opts.shopName);
  return `${httpsBase}/api/icon?text=${encodeURIComponent(
    monogram
  )}&bg=${encodeURIComponent(brandHex)}`;
}

export function buildGoogleWalletHeroUrl(opts: {
  currentStamps: number;
  stampsRequired: number;
  brandColor?: string | null;
  accentColor?: string | null;
  rewardTitle?: string | null;
}): string {
  const httpsBase = getGoogleWalletHttpsBase();
  const brandHex = resolveGoogleWalletBrandColor(opts.brandColor);
  const defaultAccent = resolveGoogleWalletAccentColor(brandHex);
  const accentHex = opts.accentColor
    ? normalizeHex(opts.accentColor, defaultAccent)
    : defaultAccent;
  const stamps = Math.max(0, Math.round(opts.currentStamps || 0));
  const total = Math.max(1, Math.min(20, Math.round(opts.stampsRequired || 4)));
  const reward = opts.rewardTitle?.trim() || "";

  const params = new URLSearchParams({
    stamps: String(stamps),
    total: String(total),
    bg: brandHex,
    accent: accentHex,
  });
  if (reward) {
    params.set("reward", reward);
  }
  return `${httpsBase}/api/wallet/hero?${params.toString()}`;
}

async function signRs256Jwt(
  creds: GoogleServiceAccountCreds,
  claims: Record<string, unknown>
): Promise<string> {
  const header = base64UrlEncodeJson({ alg: "RS256", typ: "JWT" });
  const claim = base64UrlEncodeJson(claims);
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
  return `${unsignedJwt}.${base64UrlEncodeBytes(
    new Uint8Array(signatureBuffer)
  )}`;
}

async function getGoogleAccessToken(
  creds: GoogleServiceAccountCreds
): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1000);
  if (cachedAccessToken && cachedAccessToken.expiresAtMs > Date.now() + 60_000) {
    return cachedAccessToken.token;
  }

  const assertion = await signRs256Jwt(creds, {
    iss: creds.clientEmail,
    scope: "https://www.googleapis.com/auth/wallet_object.issuer",
    aud: "https://oauth2.googleapis.com/token",
    iat: nowSec,
    exp: nowSec + 3600,
  });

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

function buildGoogleImagePayload(uri: string, altText: string) {
  return {
    sourceUri: { uri },
    contentDescription: {
      defaultValue: {
        language: "en-US",
        value: altText,
      },
    },
  };
}

async function upsertGoogleWalletClass(params: {
  accessToken: string;
  objectType: GoogleWalletObjectType;
  classId: string;
  shopName: string;
  brandHex: string;
  logoUri: string;
  heroUri: string;
  rewardTitle: string;
}): Promise<void> {
  const isGeneric = params.objectType === "genericObject";
  const classResource = isGeneric ? "genericClass" : "loyaltyClass";
  const baseUrl = `https://walletobjects.googleapis.com/walletobjects/v1/${classResource}`;
  const classUrl = `${baseUrl}/${encodeURIComponent(params.classId)}`;

  const classPayload = isGeneric
    ? {
        id: params.classId,
      }
    : {
        id: params.classId,
        issuerName: params.shopName || "NextVisit",
        programName: params.shopName
          ? `${params.shopName} Rewards`
          : "NextVisit Rewards",
        hexBackgroundColor: params.brandHex,
        programLogo: buildGoogleImagePayload(
          params.logoUri,
          `${params.shopName || "Shop"} logo`
        ),
        heroImage: buildGoogleImagePayload(
          params.heroUri,
          `${params.shopName || "Shop"} loyalty stamps`
        ),
        reviewStatus: "UNDER_REVIEW",
        multipleDevicesAndHoldersAllowedStatus: "MULTIPLE_HOLDERS",
      };

  const patchRes = await fetch(classUrl, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${params.accessToken}`,
    },
    body: JSON.stringify(classPayload),
  });

  if (patchRes.ok) {
    return;
  }

  if (patchRes.status === 404) {
    const createRes = await fetch(baseUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${params.accessToken}`,
      },
      body: JSON.stringify(classPayload),
    });
    if (!createRes.ok && createRes.status !== 409) {
      const errBody = await createRes.text().catch(() => "");
      console.warn(
        `[GoogleWallet] POST ${baseUrl} -> HTTP ${createRes.status} | body=${errBody}`
      );
    }
  }
}

export async function createDirectGoogleWalletPass(params: {
  passId: string;
  programId: string;
  shopName: string;
  brandColor?: string | null;
  logoUrl?: string | null;
  customerName: string;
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
}): Promise<
  GoogleWalletApiResult & { resourceId: string; googleSaveUrl: string }
> {
  const creds = getGoogleWalletConfig();
  if (!creds) {
    return {
      ok: false,
      status: 0,
      body: "",
      endpoint: "",
      resourceId: params.passId,
      googleSaveUrl: "",
      error:
        "Google Wallet direct credentials (GOOGLE_WALLET_ISSUER_ID / service account) are not configured.",
    };
  }

  const objectType = params.objectType ?? creds.objectType;
  const resourceId = resolveGoogleWalletResourceId(
    creds.issuerId,
    null,
    params.passId
  );
  const classId = resolveGoogleWalletClassId(creds.issuerId, params.programId);
  const brandHex = resolveGoogleWalletBrandColor(params.brandColor);
  const logoUri = resolveGoogleWalletLogoUrl({
    shopName: params.shopName,
    brandColor: brandHex,
    logoUrl: params.logoUrl,
  });
  const heroUri = buildGoogleWalletHeroUrl({
    currentStamps: params.currentStamps,
    stampsRequired: params.stampsRequired,
    brandColor: brandHex,
    rewardTitle: params.rewardTitle,
  });
  const memberCode = getMemberCode(params.passId);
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

  const baseObjectEndpoint = `https://walletobjects.googleapis.com/walletobjects/v1/${objectType}`;

  try {
    const accessToken = await getGoogleAccessToken(creds);
    await upsertGoogleWalletClass({
      accessToken,
      objectType,
      classId,
      shopName: params.shopName,
      brandHex,
      logoUri,
      heroUri,
      rewardTitle: params.rewardTitle,
    });

    const objectBody =
      objectType === "genericObject"
        ? {
            id: resourceId,
            classId,
            state: "ACTIVE",
            hexBackgroundColor: brandHex,
            logo: buildGoogleImagePayload(
              logoUri,
              `${params.shopName || "Shop"} logo`
            ),
            heroImage: buildGoogleImagePayload(
              heroUri,
              `${params.currentStamps} of ${params.stampsRequired} stamps`
            ),
            cardTitle: {
              defaultValue: {
                language: "en-US",
                value: params.shopName || "NextVisit",
              },
            },
            header: {
              defaultValue: {
                language: "en-US",
                value: params.rewardTitle || "Loyalty Card",
              },
            },
            barcode: {
              type: "QR_CODE",
              value: params.passId,
              alternateText: memberCode,
            },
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
            id: resourceId,
            classId,
            state: "ACTIVE",
            accountId: memberCode,
            accountName: params.customerName || "Member",
            barcode: {
              type: "QR_CODE",
              value: params.passId,
              alternateText: memberCode,
            },
            loyaltyPoints: {
              label: "Stamps",
              balance: {
                string: stampLabel,
              },
            },
            heroImage: buildGoogleImagePayload(
              heroUri,
              `${params.currentStamps} of ${params.stampsRequired} stamps`
            ),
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

    let res = await fetch(baseObjectEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(objectBody),
    });

    if (res.status === 409) {
      res = await fetch(
        `${baseObjectEndpoint}/${encodeURIComponent(resourceId)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify(objectBody),
        }
      );
    }

    const responseBody = await res.text().catch(() => "");
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        body: responseBody,
        endpoint: baseObjectEndpoint,
        resourceId,
        googleSaveUrl: "",
        error: `Google Wallet create failed (HTTP ${res.status}): ${responseBody}`,
      };
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const saveJwt = await signRs256Jwt(creds, {
      iss: creds.clientEmail,
      aud: "google",
      origins: [getGoogleWalletHttpsBase()],
      typ: "savetowallet",
      iat: nowSec,
      payload:
        objectType === "genericObject"
          ? { genericObjects: [{ id: resourceId }] }
          : { loyaltyObjects: [{ id: resourceId }] },
    });

    return {
      ok: true,
      status: res.status,
      body: responseBody,
      endpoint: baseObjectEndpoint,
      resourceId,
      googleSaveUrl: `https://pay.google.com/gp/v/save/${saveJwt}`,
    };
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Google Wallet create failed.";
    return {
      ok: false,
      status: 0,
      body: "",
      endpoint: baseObjectEndpoint,
      resourceId,
      googleSaveUrl: "",
      error: msg,
    };
  }
}

/**
 * Patches pass fields on Google Wallet loyaltyObject/genericObject with
 * notifyPreference: "notifyOnUpdate" so stamp/field updates and the live
 * heroImage stamp strip notify and update automatically on the customer's phone.
 */
export async function patchGoogleWalletObject(params: {
  resourceId: string;
  currentStamps: number;
  stampsRequired: number;
  rewardTitle: string;
  programId?: string;
  shopName?: string;
  brandColor?: string | null;
  logoUrl?: string | null;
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
    const brandHex = resolveGoogleWalletBrandColor(params.brandColor);
    const logoUri = resolveGoogleWalletLogoUrl({
      shopName: params.shopName || "NextVisit",
      brandColor: brandHex,
      logoUrl: params.logoUrl,
    });
    const heroUri = buildGoogleWalletHeroUrl({
      currentStamps: params.currentStamps,
      stampsRequired: params.stampsRequired,
      brandColor: brandHex,
      rewardTitle: params.rewardTitle,
    });

    if (objectType === "loyaltyObject" && params.programId && params.shopName) {
      try {
        await upsertGoogleWalletClass({
          accessToken,
          objectType,
          classId: resolveGoogleWalletClassId(creds.issuerId, params.programId),
          shopName: params.shopName,
          brandHex,
          logoUri,
          heroUri,
          rewardTitle: params.rewardTitle,
        });
      } catch {
        // Non-fatal: class may belong to an external issuer
      }
    }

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
            hexBackgroundColor: brandHex,
            logo: buildGoogleImagePayload(
              logoUri,
              `${params.shopName || "Shop"} logo`
            ),
            heroImage: buildGoogleImagePayload(
              heroUri,
              `${params.currentStamps} of ${params.stampsRequired} stamps`
            ),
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
            heroImage: buildGoogleImagePayload(
              heroUri,
              `${params.currentStamps} of ${params.stampsRequired} stamps`
            ),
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
