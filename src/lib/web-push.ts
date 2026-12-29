import { createAdminClient } from "@/lib/supabase/admin";
import { createSafeClient } from "@/lib/supabase/server";
import {
  getRuntimeEnvVar,
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import { normalizeHex } from "@/lib/colors";
import { getShopMonogram } from "@/lib/png-icon";
import { getSiteUrl, PRODUCTION_SITE_URL } from "@/lib/site";

export function resolveMerchantPushAssets(opts: {
  shopName: string;
  brandColor?: string | null;
  logoUrl?: string | null;
}): { iconUrl: string; badgeUrl: string } {
  const siteUrl = getSiteUrl();
  const httpsBase = siteUrl.startsWith("https://")
    ? siteUrl
    : PRODUCTION_SITE_URL;

  const trimmedLogo = opts.logoUrl?.trim() ?? "";
  let iconUrl: string;
  if (trimmedLogo && /^https:\/\//i.test(trimmedLogo)) {
    iconUrl = trimmedLogo;
  } else if (trimmedLogo && /^http:\/\//i.test(trimmedLogo)) {
    iconUrl = trimmedLogo.replace(/^http:\/\//i, "https://");
  } else if (trimmedLogo && trimmedLogo.startsWith("/")) {
    iconUrl = `${httpsBase}${trimmedLogo}`;
  } else {
    const monogram = getShopMonogram(opts.shopName);
    const bg = normalizeHex(opts.brandColor ?? "#18181B", "#18181B");
    iconUrl = `${httpsBase}/api/icon?text=${encodeURIComponent(
      monogram
    )}&bg=${encodeURIComponent(bg)}`;
  }

  return {
    iconUrl,
    badgeUrl: `${httpsBase}/badge-96x96.png`,
  };
}

export interface PushSubscriptionRecord {
  id?: string;
  merchant_id: string;
  card_id: string;
  customer_id: string;
  pass_id?: string | null;
  location_id?: string | null;
  endpoint: string;
  p256dh: string;
  auth: string;
  created_at?: string;
}

export interface WebPushSendSummary {
  configured: boolean;
  totalTargets: number;
  sentCount: number;
  failedCount: number;
  removedCount: number;
  errors: string[];
}

export function getVapidConfig(): {
  publicKey: string;
  privateKey: string;
  subject: string;
  configured: boolean;
} {
  const publicKey = getRuntimeEnvVar(
    "NEXT_PUBLIC_VAPID_PUBLIC_KEY",
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  ).trim();
  const privateKey = getRuntimeEnvVar(
    "VAPID_PRIVATE_KEY",
    process.env.VAPID_PRIVATE_KEY
  ).trim();
  const subject =
    getRuntimeEnvVar("VAPID_SUBJECT", process.env.VAPID_SUBJECT).trim() ||
    "mailto:noreply@nextvisit.co.in";

  return {
    publicKey,
    privateKey,
    subject,
    configured: Boolean(publicKey && privateKey),
  };
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(input: string): Uint8Array {
  const clean = input.trim();
  const pad = clean.length % 4 === 0 ? "" : "=".repeat(4 - (clean.length % 4));
  const base64 = clean.replace(/-/g, "+").replace(/_/g, "/") + pad;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function concatBytes(...chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  return copy.buffer;
}

async function hmacSha256(
  keyBytes: Uint8Array,
  data: Uint8Array
): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    toArrayBuffer(keyBytes),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, toArrayBuffer(data));
  return new Uint8Array(sig);
}

async function buildVapidJwt(
  audience: string,
  subject: string,
  publicKeyB64: string,
  privateKeyB64: string
): Promise<string> {
  const pubBytes = fromBase64Url(publicKeyB64);
  if (pubBytes.length !== 65 || pubBytes[0] !== 0x04) {
    throw new Error("Invalid NEXT_PUBLIC_VAPID_PUBLIC_KEY format.");
  }

  const x = toBase64Url(pubBytes.slice(1, 33));
  const y = toBase64Url(pubBytes.slice(33, 65));

  const jwk: JsonWebKey = {
    kty: "EC",
    crv: "P-256",
    x,
    y,
    d: privateKeyB64.trim(),
    ext: true,
  };

  const privateKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  );

  const nowSec = Math.floor(Date.now() / 1000);
  const enc = new TextEncoder();
  const headerB64 = toBase64Url(
    enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" }))
  );
  const payloadB64 = toBase64Url(
    enc.encode(
      JSON.stringify({
        aud: audience,
        exp: nowSec + 12 * 3600,
        sub: subject,
      })
    )
  );

  const signingInput = `${headerB64}.${payloadB64}`;
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    privateKey,
    toArrayBuffer(enc.encode(signingInput))
  );

  return `${signingInput}.${toBase64Url(new Uint8Array(signature))}`;
}

async function encryptWebPushPayload(
  plaintextJson: string,
  uaPublicB64: string,
  authSecretB64: string
): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const uaPublic = fromBase64Url(uaPublicB64);
  const authSecret = fromBase64Url(authSecretB64);

  if (uaPublic.length !== 65 || uaPublic[0] !== 0x04) {
    throw new Error("Invalid subscription p256dh key.");
  }

  const asKeyPair = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"]
  );

  const asPublic = new Uint8Array(
    await crypto.subtle.exportKey("raw", asKeyPair.publicKey)
  );

  const uaPublicKey = await crypto.subtle.importKey(
    "raw",
    toArrayBuffer(uaPublic),
    { name: "ECDH", namedCurve: "P-256" },
    false,
    []
  );

  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: "ECDH", public: uaPublicKey },
      asKeyPair.privateKey,
      256
    )
  );

  // RFC 8291 Section 3.3 Key Derivation
  const prkKey = await hmacSha256(authSecret, ecdhSecret);
  const keyInfo = concatBytes(enc.encode("WebPush: info\x00"), uaPublic, asPublic);
  const ikm = (
    await hmacSha256(prkKey, concatBytes(keyInfo, new Uint8Array([0x01])))
  ).slice(0, 32);

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmacSha256(salt, ikm);

  const cekInfo = enc.encode("Content-Encoding: aes128gcm\x00");
  const cek = (
    await hmacSha256(prk, concatBytes(cekInfo, new Uint8Array([0x01])))
  ).slice(0, 16);

  const nonceInfo = enc.encode("Content-Encoding: nonce\x00");
  const nonce = (
    await hmacSha256(prk, concatBytes(nonceInfo, new Uint8Array([0x01])))
  ).slice(0, 12);

  const paddedPlaintext = concatBytes(
    enc.encode(plaintextJson),
    new Uint8Array([0x02])
  );

  const aesKey = await crypto.subtle.importKey(
    "raw",
    toArrayBuffer(cek),
    { name: "AES-GCM" },
    false,
    ["encrypt"]
  );

  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: toArrayBuffer(nonce), tagLength: 128 },
      aesKey,
      toArrayBuffer(paddedPlaintext)
    )
  );

  // RFC 8188 header: salt (16) || rs (4: 4096) || idlen (1: 65) || keyid (65)
  const header = new Uint8Array(16 + 4 + 1 + 65);
  header.set(salt, 0);
  header[16] = 0x00;
  header[17] = 0x00;
  header[18] = 0x10;
  header[19] = 0x00;
  header[20] = asPublic.length;
  header.set(asPublic, 21);

  return concatBytes(header, ciphertext);
}

export async function sendSingleWebPush(
  subscription: Pick<PushSubscriptionRecord, "endpoint" | "p256dh" | "auth">,
  payload: {
    title: string;
    body: string;
    url?: string;
    icon?: string;
    badge?: string;
  }
): Promise<{ ok: boolean; status: number; expired: boolean; error?: string }> {
  const vapid = getVapidConfig();
  if (!vapid.configured) {
    return {
      ok: false,
      status: 0,
      expired: false,
      error: "VAPID keys not configured.",
    };
  }

  try {
    const endpointUrl = new URL(subscription.endpoint);
    const audience = endpointUrl.origin;

    const jwt = await buildVapidJwt(
      audience,
      vapid.subject,
      vapid.publicKey,
      vapid.privateKey
    );

    const siteUrl = getSiteUrl();
    const httpsBase = siteUrl.startsWith("https://")
      ? siteUrl
      : PRODUCTION_SITE_URL;

    const encryptedBody = await encryptWebPushPayload(
      JSON.stringify({
        title: payload.title,
        body: payload.body,
        url: payload.url || "/",
        icon: payload.icon || `${httpsBase}/icon-192.png`,
        badge: payload.badge || `${httpsBase}/badge-96x96.png`,
      }),
      subscription.p256dh,
      subscription.auth
    );

    const res = await fetch(subscription.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Encoding": "aes128gcm",
        Authorization: `vapid t=${jwt}, k=${vapid.publicKey}`,
        TTL: "86400",
        Urgency: "high",
      },
      body: toArrayBuffer(encryptedBody),
    });

    const expired = res.status === 404 || res.status === 410;
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return {
        ok: false,
        status: res.status,
        expired,
        error: errText || `Push service HTTP ${res.status}`,
      };
    }

    return { ok: true, status: res.status, expired: false };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      expired: false,
      error: err instanceof Error ? err.message : "Web Push delivery failed.",
    };
  }
}

function isMissingPushColumnError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  const code = (err.code ?? "").toUpperCase();
  const msg = (err.message ?? "").toLowerCase();
  return (
    code === "42703" ||
    code === "PGRST204" ||
    ((msg.includes("pass_id") || msg.includes("location_id")) &&
      (msg.includes("does not exist") || msg.includes("could not find")))
  );
}

export async function savePushSubscription(
  record: PushSubscriptionRecord
): Promise<void> {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase is not configured.");
  }

  const dbClient = isSupabaseAdminConfigured()
    ? createAdminClient()
    : await createSafeClient();

  if (!dbClient) {
    throw new Error("Database unavailable.");
  }

  const passIdValue = record.pass_id || record.customer_id;
  const locationIdValue = record.location_id || null;

  let { error } = await dbClient
    .from("push_subscriptions")
    .upsert(
      {
        merchant_id: record.merchant_id,
        card_id: record.card_id,
        customer_id: record.customer_id,
        pass_id: passIdValue,
        location_id: locationIdValue,
        endpoint: record.endpoint,
        p256dh: record.p256dh,
        auth: record.auth,
      },
      { onConflict: "endpoint" }
    );

  if (error && isMissingPushColumnError(error)) {
    const retryRes = await dbClient
      .from("push_subscriptions")
      .upsert(
        {
          merchant_id: record.merchant_id,
          card_id: record.card_id,
          customer_id: record.customer_id,
          endpoint: record.endpoint,
          p256dh: record.p256dh,
          auth: record.auth,
        },
        { onConflict: "endpoint" }
      );
    error = retryRes.error;
  }

  if (!error) return;

  // Safe fallback if SQL table hasn't been executed yet
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminClient();
    const { data: userRes } = await admin.auth.admin.getUserById(
      record.merchant_id
    );
    const um =
      (userRes?.user?.user_metadata as Record<string, unknown> | undefined) ?? {};
    const existing = Array.isArray(um.push_subscriptions)
      ? (um.push_subscriptions as PushSubscriptionRecord[])
      : [];

    const filtered = existing.filter((s) => s.endpoint !== record.endpoint);
    const nextList = [
      {
        ...record,
        pass_id: passIdValue,
        location_id: locationIdValue,
        created_at: new Date().toISOString(),
      },
      ...filtered,
    ].slice(0, 200);

    await admin.auth.admin.updateUserById(record.merchant_id, {
      user_metadata: {
        ...um,
        push_subscriptions: nextList,
      },
    });
    return;
  }

  throw new Error(error.message);
}

async function listMatchingSubscriptions(opts: {
  merchantId: string;
  cardId?: string;
  locationId?: string | null;
  customerIds?: string[];
}): Promise<{ rows: PushSubscriptionRecord[]; fromMetadata: boolean }> {
  if (!isSupabaseConfigured()) {
    return { rows: [], fromMetadata: false };
  }

  const dbClient = isSupabaseAdminConfigured()
    ? createAdminClient()
    : await createSafeClient();

  if (!dbClient) {
    return { rows: [], fromMetadata: false };
  }

  let query = dbClient
    .from("push_subscriptions")
    .select("*")
    .eq("merchant_id", opts.merchantId);

  if (opts.cardId) {
    query = query.eq("card_id", opts.cardId);
  }
  if (opts.customerIds && opts.customerIds.length > 0) {
    query = query.in("customer_id", opts.customerIds);
  }

  const { data, error } = await query;
  if (!error && data) {
    const rows = (data as PushSubscriptionRecord[]).filter((s) => {
      if (!opts.locationId) return true;
      return !s.location_id || s.location_id === opts.locationId;
    });
    return {
      rows,
      fromMetadata: false,
    };
  }

  // Metadata fallback if table not created yet
  if (isSupabaseAdminConfigured()) {
    try {
      const { data: userRes } =
        await createAdminClient().auth.admin.getUserById(opts.merchantId);
      const um =
        (userRes?.user?.user_metadata as Record<string, unknown> | undefined) ??
        {};
      const raw = Array.isArray(um.push_subscriptions)
        ? (um.push_subscriptions as PushSubscriptionRecord[])
        : [];
      const filtered = raw.filter((s) => {
        if (opts.cardId && s.card_id !== opts.cardId) return false;
        if (opts.locationId && s.location_id && s.location_id !== opts.locationId) {
          return false;
        }
        if (
          opts.customerIds &&
          opts.customerIds.length > 0 &&
          !opts.customerIds.includes(s.customer_id)
        ) {
          return false;
        }
        return true;
      });
      return { rows: filtered, fromMetadata: true };
    } catch {
      return { rows: [], fromMetadata: true };
    }
  }

  return { rows: [], fromMetadata: false };
}

async function deleteExpiredEndpoints(
  merchantId: string,
  endpoints: string[],
  fromMetadata: boolean
): Promise<void> {
  if (endpoints.length === 0) return;

  if (!fromMetadata) {
    try {
      const dbClient = isSupabaseAdminConfigured()
        ? createAdminClient()
        : await createSafeClient();
      if (dbClient) {
        await dbClient
          .from("push_subscriptions")
          .delete()
          .in("endpoint", endpoints);
      }
    } catch {
      // Ignore cleanup errors
    }
    return;
  }

  if (isSupabaseAdminConfigured()) {
    try {
      const admin = createAdminClient();
      const { data: userRes } = await admin.auth.admin.getUserById(merchantId);
      const um =
        (userRes?.user?.user_metadata as Record<string, unknown> | undefined) ??
        {};
      const raw = Array.isArray(um.push_subscriptions)
        ? (um.push_subscriptions as PushSubscriptionRecord[])
        : [];
      const endpointSet = new Set(endpoints);
      await admin.auth.admin.updateUserById(merchantId, {
        user_metadata: {
          ...um,
          push_subscriptions: raw.filter((s) => !endpointSet.has(s.endpoint)),
        },
      });
    } catch {
      // Ignore cleanup errors
    }
  }
}

export async function sendWebPushToCustomerSubscriptions(opts: {
  merchantId: string;
  cardId?: string;
  locationId?: string | null;
  customerIds?: string[];
  title: string;
  body: string;
  urlForCustomer?: (customerId: string, cardId: string) => string;
  icon?: string;
  badge?: string;
}): Promise<WebPushSendSummary> {
  const vapid = getVapidConfig();
  if (!vapid.configured) {
    return {
      configured: false,
      totalTargets: 0,
      sentCount: 0,
      failedCount: 0,
      removedCount: 0,
      errors: [],
    };
  }

  const { rows, fromMetadata } = await listMatchingSubscriptions({
    merchantId: opts.merchantId,
    cardId: opts.cardId,
    locationId: opts.locationId,
    customerIds: opts.customerIds,
  });

  if (rows.length === 0) {
    return {
      configured: true,
      totalTargets: 0,
      sentCount: 0,
      failedCount: 0,
      removedCount: 0,
      errors: [],
    };
  }

  const expiredEndpoints: string[] = [];
  const errors: string[] = [];
  let sentCount = 0;
  let failedCount = 0;

  const siteUrl = getSiteUrl();
  const httpsBase = siteUrl.startsWith("https://")
    ? siteUrl
    : PRODUCTION_SITE_URL;

  const results = await Promise.all(
    rows.map(async (sub) => {
      const url = opts.urlForCustomer
        ? opts.urlForCustomer(sub.customer_id, sub.card_id)
        : `/join/${sub.card_id}?passId=${encodeURIComponent(sub.customer_id)}`;
      const res = await sendSingleWebPush(sub, {
        title: opts.title,
        body: opts.body,
        url,
        icon: opts.icon || `${httpsBase}/icon-192.png`,
        badge: opts.badge || `${httpsBase}/badge-96x96.png`,
      });
      return { sub, res };
    })
  );

  for (const { sub, res } of results) {
    if (res.ok) {
      sentCount += 1;
    } else {
      failedCount += 1;
      if (res.expired) {
        expiredEndpoints.push(sub.endpoint);
      } else if (res.error) {
        errors.push(`HTTP ${res.status}: ${res.error}`);
      }
    }
  }

  if (expiredEndpoints.length > 0) {
    await deleteExpiredEndpoints(opts.merchantId, expiredEndpoints, fromMetadata);
  }

  return {
    configured: true,
    totalTargets: rows.length,
    sentCount,
    failedCount,
    removedCount: expiredEndpoints.length,
    errors: errors.slice(0, 5),
  };
}
