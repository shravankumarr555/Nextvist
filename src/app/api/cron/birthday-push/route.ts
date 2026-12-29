import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getRuntimeEnvVar,
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import { getLocationsForMerchant } from "@/lib/multistore";
import {
  getVapidConfig,
  resolveMerchantPushAssets,
  sendSingleWebPush,
  type PushSubscriptionRecord,
} from "@/lib/web-push";

interface BirthdayPassRow {
  id: string;
  program_id: string;
  location_id?: string | null;
  customer_name: string;
  date_of_birth: string | null;
  last_birthday_push_year?: number | null;
  loyalty_programs:
    | {
        id: string;
        merchant_id: string;
        location_id?: string | null;
        reward_title: string;
        merchants:
          | {
              id: string;
              shop_name: string;
              brand_color: string;
              logo_url: string | null;
            }
          | Array<{
              id: string;
              shop_name: string;
              brand_color: string;
              logo_url: string | null;
            }>
          | null;
      }
    | Array<{
        id: string;
        merchant_id: string;
        location_id?: string | null;
        reward_title: string;
        merchants:
          | {
              id: string;
              shop_name: string;
              brand_color: string;
              logo_url: string | null;
            }
          | Array<{
              id: string;
              shop_name: string;
              brand_color: string;
              logo_url: string | null;
            }>
          | null;
      }>
    | null;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function getTodayIstDateParts(): {
  istDate: string;
  istYear: number;
  monthDay: string;
} {
  const istDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const [yearStr] = istDate.split("-");
  return {
    istDate,
    istYear: Number(yearStr),
    monthDay: istDate.slice(5, 10), // MM-DD
  };
}

function authorizeCronRequest(request: Request): NextResponse | null {
  const expectedSecret = getRuntimeEnvVar(
    "CRON_SECRET",
    process.env.CRON_SECRET
  ).trim();

  if (!expectedSecret) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured on the server." },
      { status: 500 }
    );
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const bearerToken = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const headerSecret = request.headers.get("x-cron-secret")?.trim() ?? "";
  const querySecret =
    new URL(request.url).searchParams.get("secret")?.trim() ?? "";

  const provided = bearerToken || headerSecret || querySecret;
  if (!constantTimeEqual(provided, expectedSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return null;
}

async function handleBirthdayPushCron(request: Request) {
  const authError = authorizeCronRequest(request);
  if (authError) return authError;

  if (!isSupabaseConfigured() || !isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Supabase admin credentials are not configured." },
      { status: 500 }
    );
  }

  const vapid = getVapidConfig();
  if (!vapid.configured) {
    return NextResponse.json(
      { error: "VAPID push keys are not configured." },
      { status: 500 }
    );
  }

  try {
    const admin = createAdminClient();
    const { istDate, istYear, monthDay } = getTodayIstDateParts();

    const { data: passRows, error: passErr } = await admin
      .from("customer_passes")
      .select(
        "id, program_id, location_id, customer_name, date_of_birth, last_birthday_push_year, loyalty_programs(id, merchant_id, location_id, reward_title, merchants(id, shop_name, brand_color, logo_url))"
      )
      .not("date_of_birth", "is", null)
      .limit(5000);

    if (passErr) {
      return NextResponse.json({ error: passErr.message }, { status: 500 });
    }

    const birthdayPasses = ((passRows as BirthdayPassRow[] | null) ?? []).filter(
      (row) => {
        if (!row.date_of_birth) return false;
        const dobMonthDay = String(row.date_of_birth).slice(5, 10);
        if (dobMonthDay !== monthDay) return false;
        return row.last_birthday_push_year !== istYear;
      }
    );

    if (birthdayPasses.length === 0) {
      return NextResponse.json({
        ok: true,
        istDate,
        istYear,
        matchedPasses: 0,
        sentCount: 0,
        failedCount: 0,
        removedExpired: 0,
      });
    }

    const passIds = birthdayPasses.map((p) => p.id);
    const { data: subRows, error: subErr } = await admin
      .from("push_subscriptions")
      .select("*")
      .in("pass_id", passIds);

    if (subErr) {
      return NextResponse.json({ error: subErr.message }, { status: 500 });
    }

    const allSubs = (subRows as PushSubscriptionRecord[] | null) ?? [];
    const defaultLocByMerchant = new Map<string, string | null>();
    const expiredEndpoints: string[] = [];
    const errors: string[] = [];
    let sentCount = 0;
    let failedCount = 0;
    let passesUpdated = 0;

    for (const pass of birthdayPasses) {
      const program = Array.isArray(pass.loyalty_programs)
        ? pass.loyalty_programs[0]
        : pass.loyalty_programs;
      const merchant = program
        ? Array.isArray(program.merchants)
          ? program.merchants[0]
          : program.merchants
        : null;

      if (!program || !merchant) continue;

      let passLocationId = pass.location_id ?? program.location_id ?? null;
      if (!passLocationId) {
        if (!defaultLocByMerchant.has(program.merchant_id)) {
          const locs = await getLocationsForMerchant(program.merchant_id);
          const defLoc =
            locs.find((l) => l.is_default)?.id ?? locs[0]?.id ?? null;
          defaultLocByMerchant.set(program.merchant_id, defLoc);
        }
        passLocationId = defaultLocByMerchant.get(program.merchant_id) ?? null;
      }

      // Strictly match active subscriptions for both pass_id and location_id
      const matchingSubs = allSubs.filter((sub) => {
        if (sub.pass_id !== pass.id) return false;
        if (passLocationId) {
          return sub.location_id === passLocationId;
        }
        return sub.location_id == null;
      });

      if (matchingSubs.length === 0) continue;

      const { iconUrl, badgeUrl } = resolveMerchantPushAssets({
        shopName: merchant.shop_name,
        brandColor: merchant.brand_color,
        logoUrl: merchant.logo_url,
      });

      const customerName = pass.customer_name?.trim() || "Friend";
      const bodyText = `Happy Birthday, ${customerName}! 🎉 Visit us today for a special birthday reward.`;

      let sentForPass = 0;
      for (const sub of matchingSubs) {
        const res = await sendSingleWebPush(sub, {
          title: merchant.shop_name,
          body: bodyText,
          icon: iconUrl,
          badge: badgeUrl,
          url: `/card/${encodeURIComponent(pass.id)}`,
        });

        if (res.ok) {
          sentCount += 1;
          sentForPass += 1;
        } else {
          failedCount += 1;
          if (res.expired) {
            expiredEndpoints.push(sub.endpoint);
          } else if (res.error) {
            errors.push(`pass=${pass.id} HTTP ${res.status}: ${res.error}`);
          }
        }
      }

      if (sentForPass > 0) {
        const { error: markErr } = await admin
          .from("customer_passes")
          .update({ last_birthday_push_year: istYear })
          .eq("id", pass.id);
        if (!markErr) {
          passesUpdated += 1;
        }
      }
    }

    if (expiredEndpoints.length > 0) {
      await admin
        .from("push_subscriptions")
        .delete()
        .in("endpoint", expiredEndpoints);
    }

    return NextResponse.json({
      ok: true,
      istDate,
      istYear,
      matchedPasses: birthdayPasses.length,
      passesUpdated,
      sentCount,
      failedCount,
      removedExpired: expiredEndpoints.length,
      errors: errors.slice(0, 10),
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Birthday push cron execution failed.",
      },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  return handleBirthdayPushCron(request);
}

export async function POST(request: Request) {
  return handleBirthdayPushCron(request);
}
