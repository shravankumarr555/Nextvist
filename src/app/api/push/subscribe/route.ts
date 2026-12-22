import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createSafeClient } from "@/lib/supabase/server";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import { savePushSubscription } from "@/lib/web-push";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 }
    );
  }

  try {
    const body = (await request.json()) as {
      customerId?: string;
      cardId?: string;
      subscription?: {
        endpoint?: string;
        keys?: {
          p256dh?: string;
          auth?: string;
        };
      };
    };

    const customerId = String(body.customerId ?? "").trim();
    const endpoint = String(body.subscription?.endpoint ?? "").trim();
    const p256dh = String(body.subscription?.keys?.p256dh ?? "").trim();
    const auth = String(body.subscription?.keys?.auth ?? "").trim();

    if (!customerId || !endpoint || !p256dh || !auth) {
      return NextResponse.json(
        { error: "customerId and valid push subscription keys are required." },
        { status: 400 }
      );
    }

    const dbClient = isSupabaseAdminConfigured()
      ? createAdminClient()
      : await createSafeClient();

    if (!dbClient) {
      return NextResponse.json(
        { error: "Database unavailable." },
        { status: 500 }
      );
    }

    const { data: passRow, error: passErr } = await dbClient
      .from("customer_passes")
      .select("id, program_id, loyalty_programs(id, merchant_id)")
      .eq("id", customerId)
      .maybeSingle();

    if (passErr || !passRow || !passRow.loyalty_programs) {
      return NextResponse.json(
        { error: "Customer loyalty pass not found." },
        { status: 404 }
      );
    }

    const program = Array.isArray(passRow.loyalty_programs)
      ? passRow.loyalty_programs[0]
      : passRow.loyalty_programs;

    await savePushSubscription({
      merchant_id: program.merchant_id,
      card_id: program.id,
      customer_id: passRow.id,
      endpoint,
      p256dh,
      auth,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Could not save push subscription.",
      },
      { status: 500 }
    );
  }
}
