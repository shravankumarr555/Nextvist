import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createSafeClient } from "@/lib/supabase/server";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import type { PrivateReviewFeedback } from "@/lib/merchant-data";
import {
  getLocationsForMerchant,
  parseLocationMappingMetadata,
  resolvePassLocationId,
  resolveProgramLocationId,
} from "@/lib/multistore";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 }
    );
  }

  try {
    const body = (await request.json()) as {
      programId?: string;
      passId?: string | null;
      pass_id?: string | null;
      locationId?: string | null;
      location_id?: string | null;
      rating?: number;
      comment?: string;
      feedback?: string;
      customerName?: string;
      customerPhone?: string;
    };

    const programId = body.programId?.trim() ?? "";
    const passId = (body.pass_id ?? body.passId)?.trim() || null;
    const requestedLocationId =
      (body.location_id ?? body.locationId)?.trim() || null;
    const rating = Math.round(Number(body.rating ?? 0));
    const comment = (body.comment ?? body.feedback ?? "").trim();
    const customerName = body.customerName?.trim() || "Customer";
    const customerPhone = body.customerPhone?.trim() || "";

    if ((!programId && !passId) || !Number.isFinite(rating) || rating < 1 || rating > 5) {
      return NextResponse.json(
        { error: "Program ID (or Pass ID) and rating (1-5) are required." },
        { status: 400 }
      );
    }

    if (rating <= 2 && !comment) {
      return NextResponse.json(
        { error: "Please share how we can improve your next visit." },
        { status: 400 }
      );
    }

    const dbClient = isSupabaseAdminConfigured()
      ? createAdminClient()
      : await createSafeClient();

    if (!dbClient) {
      return NextResponse.json({
        ok: true,
        storedInTable: false,
        id: randomUUID(),
      });
    }

    let resolvedProgramId = programId;
    let resolvedPassLocationId: string | null = null;
    if (passId) {
      const { data: passRow } = await dbClient
        .from("customer_passes")
        .select("id, program_id, location_id")
        .eq("id", passId)
        .maybeSingle<{
          id: string;
          program_id: string;
          location_id?: string | null;
        }>();
      if (passRow) {
        if (!resolvedProgramId) {
          resolvedProgramId = passRow.program_id;
        }
        resolvedPassLocationId = passRow.location_id ?? null;
      }
    }

    const { data: program, error: progErr } = await dbClient
      .from("loyalty_programs")
      .select("id, merchant_id, location_id")
      .eq("id", resolvedProgramId)
      .maybeSingle<{
        id: string;
        merchant_id: string;
        location_id?: string | null;
      }>();

    if (progErr || !program) {
      return NextResponse.json(
        { error: "Loyalty program not found." },
        { status: 404 }
      );
    }

    let rawUm: Record<string, unknown> = {};
    if (isSupabaseAdminConfigured()) {
      const { data: userRes } = await createAdminClient().auth.admin.getUserById(
        program.merchant_id
      );
      rawUm = (userRes?.user?.user_metadata ?? {}) as Record<string, unknown>;
    }

    const { locationProgramMap, passLocationMap } =
      parseLocationMappingMetadata(rawUm);
    const locations = await getLocationsForMerchant(program.merchant_id, rawUm);
    const defaultLocationId =
      locations.find((l) => l.is_default)?.id ?? locations[0]?.id ?? null;
    const programLocationId = resolveProgramLocationId(
      program,
      locationProgramMap,
      defaultLocationId
    );
    const effectiveLocationId =
      requestedLocationId ||
      (passId
        ? resolvePassLocationId(
            { id: passId, location_id: resolvedPassLocationId },
            programLocationId,
            passLocationMap
          )
        : programLocationId);

    const reviewId = randomUUID();
    let storedInTable = false;

    const { error: insertErr } = await dbClient.from("customer_reviews").insert({
      id: reviewId,
      merchant_id: program.merchant_id,
      program_id: program.id,
      pass_id: passId,
      location_id: effectiveLocationId,
      rating,
      comment,
      customer_name: customerName,
      customer_phone: customerPhone,
    });

    if (!insertErr) {
      storedInTable = true;
    } else {
      const msg = insertErr.message.toLowerCase();
      const missingTable =
        insertErr.code === "42P01" ||
        msg.includes("does not exist") ||
        msg.includes("could not find the table");
      if (!missingTable) {
        console.error("[POST /api/reviews] customer_reviews insert error:", insertErr);
      }
    }

    // Keep syncing private inbox in user_metadata for 1-2 star feedback so /dashboard/reviews stays populated
    const entry: PrivateReviewFeedback = {
      id: reviewId,
      rating,
      feedback: comment,
      customerName,
      customerPhone,
      createdAt: new Date().toISOString(),
      resolved: false,
    };

    if (rating <= 2 && isSupabaseAdminConfigured()) {
      const prevReviews = Array.isArray(rawUm.private_reviews)
        ? (rawUm.private_reviews as PrivateReviewFeedback[])
        : [];
      const nextReviews = [entry, ...prevReviews].slice(0, 50);

      await createAdminClient().auth.admin.updateUserById(program.merchant_id, {
        user_metadata: {
          ...rawUm,
          private_reviews: nextReviews,
        },
      });
    }

    return NextResponse.json({
      ok: true,
      id: reviewId,
      storedInTable,
      pass_id: passId,
      location_id: effectiveLocationId,
      rating,
      comment,
      review: entry,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
