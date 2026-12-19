import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  getRuntimeEnvVar,
  isSupabaseConfigured,
} from "@/lib/supabase/env";

const PLAN_AMOUNT_PAISE = {
  monthly: 29900,
  yearly: 449900,
} as const;

type BillingPlanInterval = keyof typeof PLAN_AMOUNT_PAISE;

interface RazorpayOrderResponse {
  id: string;
  amount: number;
  currency: string;
  status?: string;
  error?: {
    description?: string;
    code?: string;
  };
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
      plan?: string;
      merchantId?: string;
    };

    const plan: BillingPlanInterval | null =
      body.plan === "monthly" || body.plan === "yearly" ? body.plan : null;

    if (!plan) {
      return NextResponse.json(
        { error: 'Invalid plan. Expected "monthly" or "yearly".' },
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

    const keyId = getRuntimeEnvVar(
      "NEXT_PUBLIC_RAZORPAY_KEY_ID",
      process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID
    );
    const keySecret = getRuntimeEnvVar(
      "RAZORPAY_KEY_SECRET",
      process.env.RAZORPAY_KEY_SECRET
    );

    if (!keyId || !keySecret) {
      return NextResponse.json(
        {
          error:
            "Razorpay API keys are not configured. Add NEXT_PUBLIC_RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in environment settings.",
        },
        { status: 500 }
      );
    }

    const amount = PLAN_AMOUNT_PAISE[plan];
    const basicAuth = btoa(`${keyId}:${keySecret}`);
    const receipt = `nv_${user.id.replace(/-/g, "").slice(0, 12)}_${Date.now()}`.slice(
      0,
      40
    );

    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${basicAuth}`,
      },
      body: JSON.stringify({
        amount,
        currency: "INR",
        receipt,
        notes: {
          merchantId: user.id,
          plan,
        },
      }),
    });

    const orderData = (await rzpRes.json()) as RazorpayOrderResponse;

    if (!rzpRes.ok || !orderData?.id) {
      return NextResponse.json(
        {
          error:
            orderData?.error?.description ||
            `Razorpay order creation failed (${rzpRes.status}).`,
        },
        { status: rzpRes.status >= 400 ? rzpRes.status : 502 }
      );
    }

    return NextResponse.json({
      orderId: orderData.id,
      amount: orderData.amount,
      currency: orderData.currency,
      keyId,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
