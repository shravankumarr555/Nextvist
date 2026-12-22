import { getRuntimeEnvVar } from "@/lib/supabase/env";

export interface KioskTokenPayload {
  pid: string; // programId
  mid: string; // merchantId
  lid?: string; // locationId
  sc?: string; // storeCode
  iat: number; // issued at (unix seconds)
  exp: number; // expires at (unix seconds)
  bkt: number; // rotation bucket
}

const DEFAULT_ROTATION_SECONDS = 45;
const TOKEN_VALIDITY_SECONDS = 95;

function getKioskSigningSecret(): string {
  const secret =
    getRuntimeEnvVar("SUPABASE_SECRET_KEY", process.env.SUPABASE_SECRET_KEY) ||
    getRuntimeEnvVar("WALLET_API_KEY", process.env.WALLET_API_KEY) ||
    getRuntimeEnvVar(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    );
  return secret ? `nextvisit-kiosk-v1:${secret}` : "nextvisit-kiosk-dev-secret";
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str: string): Uint8Array {
  const pad = str.length % 4 === 0 ? "" : "=".repeat(4 - (str.length % 4));
  const base64 = str.replace(/-/g, "+").replace(/_/g, "/") + pad;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function importHmacKey(): Promise<CryptoKey> {
  const enc = new TextEncoder();
  return crypto.subtle.importKey(
    "raw",
    enc.encode(getKioskSigningSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function createKioskStampToken(
  programId: string,
  merchantId: string,
  rotationSeconds = DEFAULT_ROTATION_SECONDS,
  location?: { locationId?: string | null; storeCode?: string | null }
): Promise<{
  token: string;
  expiresAt: number;
  refreshIntervalSeconds: number;
}> {
  const nowSec = Math.floor(Date.now() / 1000);
  const bucket = Math.floor(nowSec / rotationSeconds);
  const payload: KioskTokenPayload = {
    pid: programId,
    mid: merchantId,
    ...(location?.locationId ? { lid: location.locationId } : {}),
    ...(location?.storeCode ? { sc: location.storeCode } : {}),
    iat: nowSec,
    exp: nowSec + TOKEN_VALIDITY_SECONDS,
    bkt: bucket,
  };

  const payloadEncoded = toBase64Url(
    new TextEncoder().encode(JSON.stringify(payload))
  );
  const key = await importHmacKey();
  const sigBuffer = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payloadEncoded)
  );
  const sigEncoded = toBase64Url(new Uint8Array(sigBuffer));

  return {
    token: `${payloadEncoded}.${sigEncoded}`,
    expiresAt: payload.exp * 1000,
    refreshIntervalSeconds: rotationSeconds,
  };
}

export async function verifyKioskStampToken(token: string): Promise<
  | { valid: true; payload: KioskTokenPayload }
  | { valid: false; error: string }
> {
  const parts = token.trim().split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { valid: false, error: "Invalid counter QR code." };
  }

  try {
    const [payloadEncoded, sigEncoded] = parts;
    const key = await importHmacKey();
    const sigBytes = fromBase64Url(sigEncoded);
    const sigCopy = new Uint8Array(sigBytes.length);
    sigCopy.set(sigBytes);
    const ok = await crypto.subtle.verify(
      "HMAC",
      key,
      sigCopy.buffer,
      new TextEncoder().encode(payloadEncoded)
    );

    if (!ok) {
      return { valid: false, error: "Invalid or tampered counter QR code." };
    }

    const jsonText = new TextDecoder().decode(fromBase64Url(payloadEncoded));
    const parsed = JSON.parse(jsonText) as Partial<KioskTokenPayload>;

    if (
      typeof parsed.pid !== "string" ||
      typeof parsed.mid !== "string" ||
      typeof parsed.exp !== "number" ||
      typeof parsed.iat !== "number" ||
      typeof parsed.bkt !== "number"
    ) {
      return { valid: false, error: "Malformed counter QR payload." };
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (nowSec > parsed.exp) {
      return {
        valid: false,
        error: "This QR code expired. Scan the live QR code on the counter tablet.",
      };
    }

    return {
      valid: true,
      payload: parsed as KioskTokenPayload,
    };
  } catch {
    return { valid: false, error: "Could not verify counter QR code." };
  }
}
