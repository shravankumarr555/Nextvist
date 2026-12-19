import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getRuntimeEnvVar,
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import type { BillingState } from "@/lib/merchant-data";

async function computeHmacSha256Hex(
  secret: string,
  payload: string
): Promise<string> {
  const encoder = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signatureBuffer = await crypto.subtle.sign(
    "HMAC",
    cryptoKey,
    encoder.encode(payload)
  );
  const bytes = new Uint8Array(signatureBuffer);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 }
    );
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as {
      razorpay_order_id?: string;
      razorpay_payment_id?: string;
      razorpay_signature?: string;
      plan?: string;
      merchantId?: string;
    };

    const orderId = body.razorpay_order_id?.trim() ?? "";
    const paymentId = body.razorpay_payment_id?.trim() ?? "";
    const signature = body.razorpay_signature?.trim().toLowerCase() ?? "";

    if (!orderId || !paymentId || !signature) {
      return NextResponse.json(
        {
          error:
            "razorpay_order_id, razorpay_payment_id, and razorpay_signature are required.",
        },
        { status: 400 }
      );
    }

    const requestedMerchantId = body.merchantId?.trim() || user.id;
    if (requestedMerchantId !== user.id) {
      return NextResponse.json(
        { error: "Forbidden: merchantId does not match signed-in account." },
        { status: 403 }
      );
    }

    const keySecret = getRuntimeEnvVar(
      "RAZORPAY_KEY_SECRET",
      process.env.RAZORPAY_KEY_SECRET
    );

    if (!keySecret) {
      return NextResponse.json(
        { error: "RAZORPAY_KEY_SECRET is not configured." },
        { status: 500 }
      );
    }

    const expectedSignature = await computeHmacSha256Hex(
      keySecret,
      `${orderId}|${paymentId}`
    );

    if (!timingSafeHexEqual(expectedSignature, signature)) {
      return NextResponse.json(
        { error: "Invalid Razorpay payment signature." },
        { status: 400 }
      );
    }

    const interval: "monthly" | "yearly" =
      body.plan === "yearly" ? "yearly" : "monthly";

    const billingState: BillingState = {
      plan: "unlimited",
      tier: "pro",
      interval,
      paymentMethod: "razorpay",
      razorpayOrderId: orderId,
      razorpayPaymentId: paymentId,
      activatedAt: new Date().toISOString(),
    };

    const existingUm = (user.user_metadata ?? {}) as Record<string, unknown>;
    const nextMetadata = {
      ...existingUm,
      plan: "pro",
      billing_state: billingState,
    };

    if (isSupabaseAdminConfigured()) {
      const { error } = await createAdminClient().auth.admin.updateUserById(
        user.id,
        { user_metadata: nextMetadata }
      );
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
    } else {
      const { error } = await supabase.auth.updateUser({ data: nextMetadata });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
    }

    return NextResponse.json({
      ok: true,
      verified: true,
      plan: "pro",
      billingState,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
