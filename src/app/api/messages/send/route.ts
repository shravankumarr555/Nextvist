import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import { updateWalletPass } from "@/lib/wallet-api";
import type { AudienceSegment, MessageCampaign } from "@/lib/merchant-data";
import type { CustomerPass, LoyaltyProgram, Merchant } from "@/types/loyalty";

const TWENTY_ONE_DAYS_MS = 21 * 24 * 60 * 60 * 1000;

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
      message?: string;
      segment?: AudienceSegment;
      bonusStampAdded?: boolean;
      status?: "sent" | "scheduled" | "draft";
      scheduledFor?: string;
    };

    const message = body.message?.trim() ?? "";
    const segment: AudienceSegment =
      body.segment === "reward_waiting" || body.segment === "slipping_away"
        ? body.segment
        : "everyone";
    const status =
      body.status === "scheduled" || body.status === "draft"
        ? body.status
        : "sent";
    const bonusStampAdded = Boolean(body.bonusStampAdded);

    if (!message) {
      return NextResponse.json(
        { error: "Write a message before sending or saving." },
        { status: 400 }
      );
    }

    const dbClient = isSupabaseAdminConfigured() ? createAdminClient() : supabase;

    const { data: merchant } = await dbClient
      .from("merchants")
      .select("*")
      .eq("id", user.id)
      .maybeSingle<Merchant>();

    const { data: program } = await dbClient
      .from("loyalty_programs")
      .select("*")
      .eq("merchant_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle<LoyaltyProgram>();

    if (!merchant || !program) {
      return NextResponse.json(
        { error: "Launch your card before sending messages." },
        { status: 404 }
      );
    }

    const { data: passRows } = await dbClient
      .from("customer_passes")
      .select("*")
      .eq("program_id", program.id)
      .order("created_at", { ascending: false })
      .limit(200);

    const allPasses = (passRows as CustomerPass[]) ?? [];
    const cutoff = Date.now() - TWENTY_ONE_DAYS_MS;

    const targets = allPasses.filter((pass) => {
      if (segment === "reward_waiting") {
        return pass.current_stamps >= program.stamps_required;
      }
      if (segment === "slipping_away") {
        return new Date(pass.created_at).getTime() < cutoff;
      }
      return true;
    });

    const updatedPasses: CustomerPass[] = [];
    let deliveredCount = 0;

    if (status === "sent") {
      const changeMessage = bonusStampAdded
        ? `${message} (+1 bonus stamp added at ${merchant.shop_name})`
        : message;

      for (const pass of targets) {
        let nextStamps = pass.current_stamps;
        let currentPass = pass;

        if (bonusStampAdded) {
          nextStamps = pass.current_stamps + 1;
          const { data: stamped } = await dbClient
            .from("customer_passes")
            .update({ current_stamps: nextStamps })
            .eq("id", pass.id)
            .select("*")
            .maybeSingle<CustomerPass>();
          if (stamped) {
            currentPass = stamped;
            updatedPasses.push(stamped);
          }
        }

        try {
          await updateWalletPass(currentPass.wallet_pass_id, {
            passId: currentPass.id,
            programId: program.id,
            shopName: merchant.shop_name,
            brandColor: merchant.brand_color,
            logoUrl: merchant.logo_url,
            customerName: currentPass.customer_name,
            customerPhone: currentPass.customer_phone,
            currentStamps: nextStamps,
            stampsRequired: program.stamps_required,
            rewardTitle: program.reward_title,
            action: "broadcast",
            customChangeMessage: changeMessage,
          });
          deliveredCount += 1;
        } catch {
          // Continue sending to remaining passes even if one wallet provider call fails
        }
      }
    }

    const campaign: MessageCampaign = {
      id: randomUUID(),
      message,
      segment,
      recipientCount: targets.length,
      bonusStampAdded,
      status,
      scheduledFor: body.scheduledFor?.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    const existingUm = (user.user_metadata ?? {}) as Record<string, unknown>;
    const prevCampaigns = Array.isArray(existingUm.message_campaigns)
      ? (existingUm.message_campaigns as MessageCampaign[])
      : [];
    const nextCampaigns = [campaign, ...prevCampaigns].slice(0, 25);

    const nextMetadata = {
      ...existingUm,
      message_campaigns: nextCampaigns,
    };

    if (isSupabaseAdminConfigured()) {
      await createAdminClient().auth.admin.updateUserById(user.id, {
        user_metadata: nextMetadata,
      });
    } else {
      await supabase.auth.updateUser({ data: nextMetadata });
    }

    return NextResponse.json({
      ok: true,
      campaign,
      sentCount: status === "sent" ? deliveredCount || targets.length : 0,
      targetCount: targets.length,
      updatedPasses,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
